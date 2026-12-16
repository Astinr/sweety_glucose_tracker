import { dateError } from "../../shared/rules.js";
import { weekly, shift, highlights } from "../insights.js";

export function insightRoutes(app, query) {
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
}
