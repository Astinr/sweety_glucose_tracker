import test from "node:test";
import assert from "node:assert/strict";
import { connect } from "./db.js";
import { appFor } from "./server.js";
import { range, validate } from "./rules.js";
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
  const server = appFor(db.query).listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    await db.close();
  });
  await new Promise((resolve) => server.once("listening", resolve));
  let token = "";
  async function api(path, method = "GET", body, status = 200) {
    const r = await fetch("http://127.0.0.1:" + server.address().port + path, {
      method,
      headers: { Authorization: token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await r.json();
    assert.equal(r.status, status, JSON.stringify(result));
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
  const original = token;
  token = (
    await api("/register", "POST", { ...account, email: "b@example.org" })
  ).token;
  assert.deepEqual(await api(report), []);
  await api(item, "PUT", sample, 404);
  await api(item, "DELETE", undefined, 404);
  token = original;
  await api(item, "DELETE");
  assert.equal((await api(report)).length, 3);
});
