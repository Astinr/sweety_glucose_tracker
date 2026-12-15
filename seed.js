import { connect } from "./db.js";
import { today } from "./rules.js";
import bcrypt from "bcryptjs";
const db = await connect();
try {
  const [user] = await db.query(
    `INSERT INTO users(name,email,hash) VALUES ($1,$2,$3)
    ON CONFLICT(email) DO NOTHING RETURNING id`,
    ["Maya Rao", "maya@example.test", await bcrypt.hash("DemoOnly42!", 12)],
  );
  if (user) {
    await db.query(
      `INSERT INTO readings(owner,day,slot,value)
      SELECT $1,$2::date-d,s,(ARRAY[96,148,131,123])[s+1]+((d*17+s*7)%23)-8
      FROM generate_series(0,62) d CROSS JOIN generate_series(0,3) s
      WHERE d>0 OR s<3`,
      [user.id, today()],
    );
    console.log("Demo ready");
  } else console.log("Demo email already exists. Data unchanged.");
} finally {
  await db.close();
}
