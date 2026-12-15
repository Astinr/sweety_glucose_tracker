import express from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { connect } from "./db.js";
import { slots, dateError, validate, range } from "./rules.js";

export function appFor(query) {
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
      return res
        .status(400)
        .json({
          error:
            "Check your details. Passwords require 8 characters and at most 72 bytes.",
        });
    const address = email.trim().toLowerCase();
    let user;
    if (register) {
      [user] = await query(
        `INSERT INTO users(name,email,hash) VALUES ($1,$2,$3)
        ON CONFLICT(email) DO NOTHING RETURNING id,name`,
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
    res.json({ token, name: user.name });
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
  app.get("/readings", async (req, res) => {
    const { day, period = "daily" } = req.query;
    if (dateError(day) || !["daily", "month", "previous"].includes(period))
      return res
        .status(400)
        .json({ error: dateError(day) || "Invalid period." });
    const rows = await query(
      `SELECT id,to_char(day,'YYYY-MM-DD') AS day,slot,value
      FROM readings WHERE owner=$1 AND day BETWEEN $2 AND $3 ORDER BY readings.day,slot`,
      [req.owner, ...range(day, period)],
    );
    res.json(rows);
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
    res.json(row);
  });
  app.use((err, req, res, next) => {
    res
      .status(err.status || 500)
      .json({
        error: err.status ? "Invalid request." : "Could not process request.",
      });
  });
  return app;
}
if (import.meta.main) {
  const db = await connect();
  appFor(db.query).listen(Number(process.env.PORT || 3000), "127.0.0.1", () =>
    console.log("Sweety ready"),
  );
}
