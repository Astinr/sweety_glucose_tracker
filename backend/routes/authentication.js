import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

export function authentication(app, query) {
  const sessions = new Map();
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
}
