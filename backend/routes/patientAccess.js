import { today } from "../../shared/rules.js";

export function patientAccess(app, query) {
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
}
