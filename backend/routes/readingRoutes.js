import { slots, dateError, validate, range } from "../../shared/rules.js";

export function readingRoutes(app, query, cache) {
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
}
