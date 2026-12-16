import { fileURLToPath } from "node:url";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";

export async function connect(memory = false) {
  const db = memory
    ? new PGlite()
    : process.env.DATABASE_URL
      ? new pg.Pool({ connectionString: process.env.DATABASE_URL })
      : new PGlite(fileURLToPath(new URL("../data", import.meta.url)));
  const query = async (sql, args = []) => (await db.query(sql, args)).rows;
  await query(`CREATE TABLE IF NOT EXISTS users (
    id serial PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL, hash text NOT NULL
  )`);
  await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL
    DEFAULT 'patient' CHECK (role IN ('patient','doctor'))`);
  await query(`CREATE TABLE IF NOT EXISTS assignments (
    doctor int REFERENCES users(id) ON DELETE CASCADE,
    patient int REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY(doctor,patient), CHECK(doctor <> patient)
  )`);
  await query(`CREATE TABLE IF NOT EXISTS readings (
    id serial PRIMARY KEY, owner int NOT NULL REFERENCES users(id),
    day date NOT NULL, slot smallint NOT NULL CHECK(slot BETWEEN 0 AND 3),
    value int NOT NULL CHECK(value BETWEEN 40 AND 600),
    UNIQUE(owner,day,slot)
  )`);
  return { query, close: () => (db.end ? db.end() : db.close()) };
}
