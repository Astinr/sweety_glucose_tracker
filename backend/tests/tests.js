import test from "node:test";
import bcrypt from "bcryptjs";
import { seedDemo } from "../seed.js";
import { weekly, highlights } from "../insights.js";
import { defaultRepeatStrategy } from "bullmq";
import { logReminders, schedule } from "../reminders.js";
import RedisMock from "ioredis-mock";
import assert from "node:assert/strict";
import { connect } from "../db.js";
import { appFor } from "../server.js";
import { range, validate, today } from "../../shared/rules.js";

test("demo seed creates a usable diary and preserves edits on rerun", async (t) => {
  const db = await connect(true);
  t.after(() => db.close());
  const day = "2026-01-01";
  assert.equal((await seedDemo(db, day)).added, 251);
  const [user] = await db.query("SELECT id,hash FROM users WHERE email='maya@example.test'");
  assert.ok(await bcrypt.compare("DemoOnly42!", user.hash));
  const readings = () => db.query(
    "SELECT id,slot,value,day=$2 AS current_day FROM readings WHERE owner=$1 ORDER BY day,slot",
    [user.id, day],
  );
  const rows = await readings();
  assert.equal(rows.length, 251);
  assert.deepEqual(rows.filter(r => r.current_day).map(r => r.slot), [0,1,2]);
  await db.query("UPDATE readings SET value=101 WHERE id=$1", [rows[0].id]);
  const edited = await readings();
  assert.equal((await seedDemo(db, day)).added, 0);
  assert.deepEqual(await readings(), edited);
});

test("weekly comparison includes the selected day and handles missing days", () => {
  const day = "2024-03-02";
  const data = weekly(
    [
      { day: "2024-02-18", value: 100 },
      { day: "2024-02-25", value: 100 },
      { day, value: 140 },
    ],
    day,
  );
  assert.equal(data.count, 2);
  assert.equal(data.average, "120.0");
  assert.equal(data.change, 20);
  assert.equal(data.days[1].average, null);
  assert.equal(weekly([], day).change, null);
});
test("local AI can only select verified facts and falls back on failure", async () => {
  const facts = ["First.", "Second.", "Third."];
  const mock = (indexes) => async () => ({
    ok: true,
    json: async () => ({ response: JSON.stringify({ indexes }) }),
  });
  assert.equal(
    (await highlights(facts, "demo", mock([2, 0]))).text,
    "Third. First.",
  );
  for (const request of [
    mock([99, 1]),
    mock([1, 1]),
    async () => {
      throw Error();
    },
  ]) {
    assert.equal(
      (await highlights(facts, "demo", request)).source,
      "Calculated summary",
    );
  }
});
test("BullMQ schedules the next run at 21:00 India time each day", () => {
  const next = defaultRepeatStrategy(
    Date.parse("2026-12-16T15:29:00Z"),
    schedule,
  );
  assert.equal(next, Date.parse("2026-12-16T15:30:00Z"));
  assert.equal(defaultRepeatStrategy(next, schedule), next + 86400000);
});

test("daily log counts only today's readings and skips completed accounts", async (t) => {
  const db = await connect(true);
  t.after(() => db.close());
  await db.query(`INSERT INTO users(name,email,hash)
    SELECT 'Demo', n || '@example.test', 'unused' FROM generate_series(1,5) n`);
  await db.query(`INSERT INTO readings(owner,day,slot,value)
    SELECT id, DATE '2024-02-29', s, 110 FROM users CROSS JOIN generate_series(0,3) s
    WHERE s < id - 1`);
  await db.query(
    "INSERT INTO readings(owner,day,slot,value) VALUES(1,'2024-02-28',0,121)",
  );
  const lines = [];
  await logReminders(db.query, "2024-02-29", (line) => lines.push(line));
  assert.deepEqual(lines, [
    "[reminder] 2024-02-29 user=1 pending=4",
    "[reminder] 2024-02-29 user=2 pending=3",
    "[reminder] 2024-02-29 user=3 pending=2",
    "[reminder] 2024-02-29 user=4 pending=1",
    "[reminders] 2024-02-29 users=4",
  ]);
});

const sample = { day: "2024-02-29", slot: 0, value: 100 };
test("calendar boundaries", () => {
  assert.deepEqual(range("2024-03-10", "previous"), [
    "2024-02-01",
    "2024-02-29",
  ]);
  assert.deepEqual(range("2024-01-10", "previous"), [
    "2023-12-01",
    "2023-12-31",
  ]);
  assert.deepEqual(range("2024-01-10", "month"), ["2024-01-01", "2024-01-10"]);
});
test("reject invalid dates, slots and values", () => {
  for (const value of [39, 601, null, 90.5, "90"])
    assert.ok(validate({ ...sample, value }));
  for (const value of [40, 600])
    assert.equal(validate({ ...sample, value }), undefined);
  for (const day of ["2023-02-29", "2999-01-01"])
    assert.ok(validate({ ...sample, day }));
  assert.ok(validate({ ...sample, slot: 4 }));
});
test("API authentication, isolation, daily limits and CRUD", async (t) => {
  const db = await connect(true);
  const redis = new RedisMock();
  redis.status = "offline";
  const server = appFor(db.query, redis).listen(0, "127.0.0.1");
  t.after(async () => {
    redis.disconnect();
    server.close();
    await db.close();
  });
  await new Promise((resolve) => server.once("listening", resolve));
  let token = "";
  async function api(path, method = "GET", body, status = 200, cacheStatus) {
    const r = await fetch("http://127.0.0.1:" + server.address().port + path, {
      method,
      headers: { Authorization: token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await r.json();
    assert.equal(r.status, status, JSON.stringify(result));
    if (cacheStatus) assert.equal(r.headers.get("X-Report-Cache"), cacheStatus);
    return result;
  }
  const account = {
    name: "Test",
    email: "a@example.org",
    password: "testpass",
  };
  const path = "/readings",
    report = path + "?day=2024-03-01&period=previous";
  await api(report, "GET", undefined, 401);
  await api("/register", "POST", account);
  await api("/login", "POST", { ...account, password: "wrongpass" }, 401);
  token = (await api("/login", "POST", account)).token;
  const { id } = await api(path, "POST", sample);
  await api(path, "POST", sample, 409);
  for (let slot = 1; slot < 4; slot++)
    await api(path, "POST", { ...sample, slot });
  assert.match((await api(path, "POST", sample, 409)).error, /4 readings/);
  const item = path + "/" + id;
  await api(item, "PUT", { ...sample, value: 121 });
  assert.equal((await api(report))[0].value, 121);
  assert.equal((await api("/insights?day=2024-02-29")).count, 4);
  const original = token;
  token = (
    await api("/register", "POST", { ...account, email: "b@example.org" })
  ).token;
  assert.deepEqual(await api(report), []);
  assert.deepEqual(await api("/readings?page=1&limit=20"), []);
  await api(item, "PUT", sample, 404);
  await api(item, "DELETE", undefined, 404);
  token = original;
  await api(item, "DELETE");
  assert.equal((await api(report)).length, 3);
  await t.test(
    "report hits, account isolation and invalidation on create, move and delete",
    async () => {
      redis.status = "ready";
      const daily = "/reports?day=2023-12-29";
      const month = daily + "&period=month";
      const previous = "/reports?day=2024-01-01&period=previous";
      const check = (url, status) => api(url, "GET", undefined, 200, status);
      for (const url of [daily, month, previous])
        assert.equal((await check(url, "MISS")).count, 0);
      const created = await api(path, "POST", { ...sample, day: "2023-12-29" });
      for (const url of [daily, month, previous]) {
        assert.equal((await check(url, "MISS")).average, "100.0");
        assert.equal((await check(url, "HIT")).count, 1);
      }
      token = (
        await api("/login", "POST", { ...account, email: "b@example.org" })
      ).token;
      assert.equal((await check(daily, "MISS")).count, 0);
      token = original;
      assert.equal((await check(daily, "HIT")).highest, 100);
      const target = path + "/" + created.id;
      await api(target, "PUT", { ...sample, day: "2023-12-28", value: 130 });
      assert.equal((await check(daily, "MISS")).count, 0);
      assert.equal((await check(month, "MISS")).lowest, 130);
      await api(target, "DELETE");
      assert.equal((await check(month, "MISS")).count, 0);
      redis.status = "offline";
      assert.equal((await check(month, "BYPASS")).count, 0);
      redis.status = "offline";
    },
  );
  await t.test(
    "pagination preserves complete reports and isolates pages",
    async () => {
      await db.query(
        `INSERT INTO readings(owner,day,slot,value)
      SELECT id, DATE '2024-02-01' + d, 0, 100 FROM users
      CROSS JOIN generate_series(0,19) d WHERE email=$1`,
        [account.email],
      );
      const all = await api(report);
      assert.equal(all.length, 23);
      const first = await api("/readings?page=1&limit=20");
      const second = await api("/readings?page=2");
      assert.equal(first.length, 20);
      assert.equal(first[0].day, sample.day);
      assert.equal(second.length, 3);
      assert.deepEqual(
        new Set([...first, ...second].map((r) => r.id)),
        new Set(all.map((r) => r.id)),
      );
      assert.deepEqual(await api("/readings?page=3"), []);
      assert.deepEqual(await api(report + "&page=2&limit=5"), all.slice(5, 10));
      for (const query of [
        "page=0",
        "limit=101",
        "page=1.5",
        "limit=-1",
        "page=1&page=2",
      ])
        await api("/readings?" + query, "GET", undefined, 400);
    },
  );
  await t.test(
    "only assigned doctors can read patient reports, even on a cache hit",
    async () => {
      const doc = { ...account, email: "doc@example.org", role: "doctor" };
      const registered = await api("/register", "POST", doc);
      assert.equal(registered.role, "patient");
      await api("/patients", "GET", undefined, 403);
      const [doctor] = await db.query(
        "UPDATE users SET role='doctor' WHERE email=$1 RETURNING id",
        [doc.email],
      );
      const [patient] = await db.query("SELECT id FROM users WHERE email=$1", [
        account.email,
      ]);
      const route = "/reports?day=2024-02-29&patient=" + patient.id;
      await api(route, "GET", undefined, 403);
      token = (await api("/login", "POST", doc)).token;
      await api("/insights?day=2024-02-29", "POST", {}, 403);
      assert.deepEqual(await api("/patients"), []);
      await api(route, "GET", undefined, 403);
      await db.query("INSERT INTO assignments VALUES($1,$2)", [
        doctor.id,
        patient.id,
      ]);
      assert.deepEqual(await api("/patients"), [
        {
          id: patient.id,
          name: account.name,
          recorded: 0,
          day: sample.day,
          slot: 3,
          value: 100,
        },
      ]);
      const insights = route.replace("/reports", "/insights");
      assert.equal((await api(insights)).count, 3);
      await db.query(
        "INSERT INTO readings(owner,day,slot,value) VALUES($1,$2,0,107)",
        [patient.id, today()],
      );
      const [updated] = await api("/patients");
      assert.equal(updated.recorded, 1);
      assert.equal(updated.value, 107);
      redis.status = "ready";
      assert.equal((await api(route)).count, 3);
      await api(route, "GET", undefined, 200, "HIT");
      await api(path, "POST", sample, 403);
      await api(item, "PUT", sample, 403);
      await api(item, "DELETE", undefined, 403);
      await api(path, "GET", undefined, 403);
      await db.query("DELETE FROM assignments WHERE doctor=$1", [doctor.id]);
      await api(route, "GET", undefined, 403);
      await api(insights, "GET", undefined, 403);
      assert.deepEqual(await api("/patients"), []);
    },
  );
});
