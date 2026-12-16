import express from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { connect } from "./db.js";
import { slots, dateError, validate, range, today } from "./rules.js";

import { connectRedis, reportCache } from "./reports.js";
import { startReminders } from "./reminders.js";
import { weekly, shift, highlights } from "./insights.js";

export function appFor(query, redis = null) {
  const cache = reportCache(redis);
  const app = express();
  const sessions = new Map();
  app.use(express.json({ limit: "8kb" }));
  app.use(express.static("dist"));
  app.get("/", (_, res) => res.sendFile("index.html", { root: process.cwd() }));
  app.post(["/register", "/login"], async (req, res) => {
    const register = req.path === "/register";
    const { name, email, password } = req.body || {};
    if (
      typeof email !== "string" ||
      !/^\S+@\S+\.\S+$/.test(email.trim()) ||
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72 ||
      (register && (typeof name !== "string" || !name.trim()))
    )
      return res.status(400).json({
        error:
          "Check your details. Passwords require 8 characters and at most 72 bytes.",
      });
    const address = email.trim().toLowerCase();
    let user;
    if (register) {
      [user] = await query(
        `INSERT INTO users(name,email,hash) VALUES ($1,$2,$3)
        ON CONFLICT(email) DO NOTHING RETURNING id,name,role`,
        [name.trim(), address, await bcrypt.hash(password, 12)],
      );
      if (!user)
        return res.status(409).json({ error: "Email already registered." });
    } else {
      [user] = await query("SELECT * FROM users WHERE email=$1", [address]);
      if (!user || !(await bcrypt.compare(password, user.hash)))
        return res.status(401).json({ error: "Incorrect email or password." });
    }
    const token = randomBytes(32).toString("hex");
    sessions.set(token, user.id);
    setTimeout(() => sessions.delete(token), 86400000).unref();
    res.json({ token, name: user.name, role: user.role });
  });
  app.use((req, res, next) => {
    req.owner = sessions.get(req.headers.authorization);
    if (!req.owner)
      return res.status(401).json({ error: "Please sign in again." });
    res.set("Cache-Control", "no-store");
    next();
  });
  app.post("/logout", (req, res) => {
    sessions.delete(req.headers.authorization);
    res.json({});
  });
  // Resolve access before reading cached data. Never trust a role from the browser.
  app.use(async (req, res, next) => {
    const [account] = await query("SELECT role FROM users WHERE id=$1", [
      req.owner,
    ]);
    const denied = () => res.status(403).json({ error: "Access denied." });
    if (!account) return denied();
    if (account.role === "patient") {
      if ("patient" in req.query || req.path === "/patients") return denied();
      return next();
    }
    if (req.method !== "GET") return denied();
    const assigned = `SELECT u.id,u.name FROM assignments a JOIN users u ON u.id=a.patient
      WHERE a.doctor=$1 AND u.role='patient'`;
    if (req.path === "/patients")
      return res.json(
        await query(
          `SELECT p.id,p.name,
          (SELECT count(*)::int FROM readings WHERE owner=p.id AND day=$2) AS recorded,
          latest.value, latest.slot, to_char(latest.day,'YYYY-MM-DD') AS day
          FROM (${assigned}) p
          LEFT JOIN LATERAL (SELECT day,slot,value FROM readings WHERE owner=p.id
            ORDER BY day DESC,slot DESC LIMIT 1) latest ON true
          ORDER BY p.name,p.id`,
          [req.owner, today()],
        ),
      );
    const { patient } = req.query;
    if (
      !["/reports", "/insights"].includes(req.path) ||
      typeof patient !== "string" ||
      !/^[1-9]\d{0,9}$/.test(patient) ||
      Number(patient) > 2147483647
    )
      return denied();
    const [match] = await query(assigned + " AND u.id=$2", [
      req.owner,
      patient,
    ]);
    if (!match) return denied();
    req.owner = match.id;
    next();
  });
  async function insights(req, res) {
    const day = req.query.day;
    if (dateError(day)) return res.status(400).json({ error: dateError(day) });
    const rows = await query(
      `SELECT to_char(day,'YYYY-MM-DD') AS day,slot,value
      FROM readings WHERE owner=$1 AND day BETWEEN $2 AND $3`,
      [req.owner, shift(day, -13), day],
    );
    const { facts, ...stats } = weekly(rows, day);
    const model = process.env.OLLAMA_MODEL;
    if (req.method === "POST") return res.json(await highlights(facts, model));
    res.json({ ...stats, aiEnabled: Boolean(model) });
  }
  app.get("/insights", insights);
  app.post("/insights", insights);
  app.get(["/readings", "/reports"], async (req, res) => {
    const { day, period, page = "1", limit = "20" } = req.query;
    const reportRoute = req.path === "/reports";
    const filtered = reportRoute || day !== undefined || period !== undefined;
    const paged = !filtered || "page" in req.query || "limit" in req.query;
    if (reportRoute && paged)
      return res.status(400).json({ error: "Use /readings for pagination." });
    if (
      filtered &&
      (dateError(day) ||
        !["daily", "month", "previous"].includes(period ?? "daily"))
    )
      return res
        .status(400)
        .json({ error: dateError(day) || "Invalid period." });
    const args = [req.owner];
    let sql = `SELECT id,to_char(day,'YYYY-MM-DD') AS day,slot,value
      FROM readings WHERE owner=$1`;
    if (filtered) {
      sql += " AND day BETWEEN $2 AND $3";
      args.push(...range(day, period ?? "daily"));
    }
    sql += filtered
      ? " ORDER BY readings.day,slot"
      : " ORDER BY readings.day DESC,slot";
    if (paged) {
      const positive = (s) => typeof s === "string" && /^[1-9]\d*$/.test(s);
      if (
        !positive(page) ||
        !positive(limit) ||
        Number(limit) > 100 ||
        !Number.isSafeInteger(Number(page) * Number(limit))
      )
        return res.status(400).json({
          error: "Use a positive whole page number and a limit from 1 to 100.",
        });
      // Fetch one extra row to detect the next page without a count query.
      const index = args.length + 1;
      sql += ` LIMIT $${index} OFFSET $${index + 1}`;
      args.push(Number(limit) + 1, (Number(page) - 1) * Number(limit));
    }
    if (!paged) {
      const { status, report } = await cache.read(
        req.owner,
        args.slice(1).join(":"),
        () => query(sql, args),
      );
      res.set("X-Report-Cache", status);
      return res.json(reportRoute ? report : report.rows);
    }
    const rows = await query(sql, args);
    res.set("X-Has-More", String(rows.length > Number(limit)));
    return res.json(rows.slice(0, Number(limit)));
  });
  app.param("id", (req, res, next, id) => {
    if (!/^\d+$/.test(id) || Number(id) > 2147483647)
      return res.status(400).json({ error: "Invalid ID." });
    next();
  });
  async function save(req, res) {
    const error = validate(req.body || {});
    if (error) return res.status(400).json({ error });
    const { day, slot, value } = req.body;
    const args = [req.owner, day, slot, value];
    const id = req.params.id;
    const existing = await query(
      "SELECT id,slot FROM readings WHERE owner=$1 AND day=$2",
      args.slice(0, 2),
    );
    const others = existing.filter((row) => row.id !== Number(id));
    if (others.length >= 4)
      return res
        .status(409)
        .json({ error: "You can add only 4 readings per day." });
    try {
      const [row] = id
        ? await query(
            "UPDATE readings SET day=$2,slot=$3,value=$4 WHERE owner=$1 AND id=$5 RETURNING id",
            [...args, id],
          )
        : await query(
            "INSERT INTO readings(owner,day,slot,value) VALUES ($1,$2,$3,$4) RETURNING id",
            args,
          );
      if (!row) return res.status(404).json({ error: "Reading unavailable." });
      await cache.invalidate(req.owner);
      res.json(row);
    } catch (e) {
      if (e.code !== "23505") throw e;
      res
        .status(409)
        .json({ error: slots[slot] + " already has a reading for this date." });
    }
  }
  app.post("/readings", save);
  app.put("/readings/:id", save);
  app.delete("/readings/:id", async (req, res) => {
    const [row] = await query(
      "DELETE FROM readings WHERE owner=$1 AND id=$2 RETURNING id",
      [req.owner, req.params.id],
    );
    if (!row) return res.status(404).json({ error: "Reading unavailable." });
    await cache.invalidate(req.owner);
    res.json(row);
  });
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({
      error: err.status ? "Invalid request." : "Could not process request.",
    });
  });
  return app;
}
if (import.meta.main) {
  const db = await connect();
  appFor(db.query, connectRedis(process.env.REDIS_URL)).listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || "127.0.0.1",
    () => {
      console.log("Sweety ready");
      startReminders(db.query, process.env.QUEUE_REDIS_URL);
    },
  );
}
