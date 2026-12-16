import { connect } from "./db.js";
import { today } from "../shared/rules.js";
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
  // Assign only newly created synthetic accounts. Never link existing users.
  const [doctor] = await db.query(
    `INSERT INTO users(name,email,hash,role) VALUES ($1,$2,$3,'doctor')
     ON CONFLICT(email) DO NOTHING RETURNING id`,
    [
      "Dr. Anika Shah",
      "doctor@example.test",
      await bcrypt.hash("DoctorDemo42!", 12),
    ],
  );
  if (doctor) {
    for (const [name, email, offset] of [
      ["Arun Das", "arun@example.test", 0],
      ["Nina Roy", "nina@example.test", 14],
    ]) {
      await db.query(
        `WITH patient AS (
        INSERT INTO users(name,email,hash) VALUES ($1,$2,$3)
        ON CONFLICT(email) DO NOTHING RETURNING id
      ), linked AS (
        INSERT INTO assignments(doctor,patient) SELECT $4,id FROM patient RETURNING patient
      ) INSERT INTO readings(owner,day,slot,value)
        SELECT linked.patient,$5::date-d,s,90+$6::int+s*9+(d*13+s*7)%27
        FROM linked CROSS JOIN generate_series(0,62) d CROSS JOIN generate_series(0,3) s
        WHERE d>0 OR s<3`,
        [
          name,
          email,
          await bcrypt.hash("DemoOnly42!", 12),
          doctor.id,
          today(),
          offset,
        ],
      );
    }
    console.log("Doctor demo ready");
  }
} finally {
  await db.close();
}
