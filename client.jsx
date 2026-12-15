import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Droplet,
  Plus,
  LogOut,
  Sunrise,
  Coffee,
  Sun,
  Moon,
  Pencil,
  Trash2,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Layers,
  X,
} from "lucide-react";
import { slots, today, validate, range } from "./rules";
import "./style.css";

const format = (d) =>
  new Date(d + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
async function api(path, method = "GET", body) {
  const response = await fetch(path, {
    method,
    headers: {
      Authorization: sessionStorage.token || "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && sessionStorage.token) logout();
    throw Error(result.error);
  }
  return result;
}
function logout() {
  sessionStorage.clear();
  location.reload();
}
function Brand() {
  return (
    <strong>
      <Droplet fill="currentColor" />
      Sweety
    </strong>
  );
}
function Auth() {
  const [signup, switchMode] = useState(false),
    [error, fail] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      const data = await api(
        signup ? "/register" : "/login",
        "POST",
        Object.fromEntries(new FormData(e.target)),
      );
      Object.assign(sessionStorage, data);
      location.reload();
    } catch (err) {
      fail(err.message);
    }
  }
  return (
    <article>
      <form onSubmit={submit}>
        <Brand />
        <h1>{signup ? "Create account" : "Welcome back"}</h1>
        {signup && (
          <label>
            Name
            <input required name="name" />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={8}
            required
            placeholder="At least 8 characters"
          />
        </label>
        <small role="alert">{error}</small>
        <button className="primary">
          {signup ? "Create account" : "Sign in"}
        </button>
        <button
          type="button"
          onClick={() => {
            switchMode(!signup);
            fail("");
          }}
        >
          {signup ? "Already registered? Sign in" : "New here? Create account"}
        </button>
      </form>
    </article>
  );
}
function Editor({ item, close, done }) {
  const [error, fail] = useState("");
  async function save(e) {
    e.preventDefault();
    const { day, slot, value } = Object.fromEntries(new FormData(e.target));
    const body = {
      day,
      slot: Number(slot),
      value: value === "" ? null : Number(value),
    };
    if (validate(body)) return fail(validate(body));
    try {
      await api(
        item.id ? "/readings/" + item.id : "/readings",
        item.id ? "PUT" : "POST",
        body,
      );
      done(day);
    } catch (err) {
      fail(err.message);
    }
  }
  return (
    <aside>
      <form onSubmit={save} noValidate>
        <div className="row">
          <h2>{item.id ? "Edit" : "Add"} reading</h2>
          <button type="button" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <label>
          Date
          <input name="day" type="date" defaultValue={item.day} />
        </label>
        <label>
          Time slot
          <select name="slot" defaultValue={item.slot}>
            {slots.map((s, i) => (
              <option key={s} value={i}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          Glucose (mg/dl)
          <input
            autoFocus
            name="value"
            type="number"
            defaultValue={item.value}
            placeholder="Enter value"
          />
        </label>
        <small role="alert">{error}</small>
        <button className="primary">Save reading</button>
      </form>
    </aside>
  );
}
function Trend({ rows }) {
  const days = [...new Set(rows.map((r) => r.day))];
  const values = days.map((d) => mean(rows.filter((r) => r.day === d)));
  const low = Math.min(...values) - 5,
    high = Math.max(...values) + 5;
  const x = (i) => 45 + (810 * i) / Math.max(days.length - 1, 1);
  const y = (v) => 20 + (150 * (high - v)) / (high - low);
  return (
    <section>
      <h2>
        Daily averages <em>mg/dl</em>
      </h2>
      <svg
        viewBox="0 0 900 210"
        width="100%"
        role="img"
        aria-label="Daily average glucose by date"
      >
        {[low, (low + high) / 2, high].map((v) => (
          <g key={v}>
            <text y={y(v) + 4}>{v.toFixed(0)}</text>
            <path stroke="#ddd" d={"M45 " + y(v) + "h820"} />
          </g>
        ))}
        <polyline
          fill="none"
          stroke="#087565"
          strokeWidth="3"
          points={values.map((v, i) => x(i) + "," + y(v)).join(" ")}
        />
        {days.map((d, i) => (
          <g key={d}>
            <circle fill="#087565" cx={x(i)} cy={y(values[i])} r="5">
              <title>
                {format(d)} · {values[i].toFixed(1)}
              </title>
            </circle>
            {i % Math.ceil(days.length / 8) === 0 && (
              <text x={x(i)} y="200" textAnchor="middle">
                {format(d).slice(0, -5)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </section>
  );
}
const mean = (rows) => rows.reduce((n, r) => n + r.value, 0) / rows.length;
function Dashboard() {
  const [day, date] = useState(today),
    [period, tab] = useState("daily"),
    [rows, set] = useState(null);
  const [item, edit] = useState(null),
    [version, refresh] = useState(0),
    [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    set(null);
    fail("");
    api("/readings?day=" + day + "&period=" + period)
      .then((data) => active && set(data))
      .catch((e) => active && fail(e.message));
    return () => {
      active = false;
    };
  }, [day, period, version]);
  function done(d) {
    edit(null);
    date(d);
    tab("daily");
    refresh((v) => v + 1);
  }
  async function remove(row) {
    if (
      !confirm(
        "Delete " + slots[row.slot] + " reading for " + format(day) + "?",
      )
    )
      return;
    try {
      await api("/readings/" + row.id, "DELETE");
      done(day);
    } catch (e) {
      fail(e.message);
    }
  }
  const daily = period === "daily",
    values = rows?.map((r) => r.value) || [];
  const free = slots.findIndex((_, i) => !rows?.some((r) => r.slot === i));
  return (
    <>
      <header>
        <div className="row">
          <Brand />
          <div className="row">
            <b>{sessionStorage.name}</b>
            <button onClick={() => api("/logout", "POST").finally(logout)}>
              <LogOut />
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main>
        <div className="row">
          <h1>Glucose overview</h1>
          <button
            className="primary"
            onClick={() => edit({ day, slot: daily && free >= 0 ? free : 0 })}
          >
            <Plus />
            Add reading
          </button>
        </div>
        <div className="row controls">
          <nav>
            {["Daily", "Month to date", "Previous month"].map((label, i) => {
              const key = ["daily", "month", "previous"][i];
              return (
                <button
                  key={key}
                  aria-pressed={period === key}
                  onClick={() => tab(key)}
                >
                  {label}
                </button>
              );
            })}
          </nav>
          <input
            aria-label="Report date"
            type="date"
            max={today()}
            value={day}
            onChange={(e) => {
              if (e.target.value && e.target.validity.valid)
                date(e.target.value);
            }}
          />
        </div>
        <p>
          {daily ? format(day) : range(day, period).map(format).join(" – ")}
        </p>
        {error ? (
          <small role="alert">{error}</small>
        ) : !rows ? (
          <p>Loading…</p>
        ) : !rows.length ? (
          <section>
            <h2>No readings yet</h2>
            <p>Add a reading or choose another date to see your report.</p>
          </section>
        ) : (
          <>
            <div className="stats">
              {[
                ["Average", mean(rows).toFixed(1), Activity],
                ["Highest", Math.max(...values), ArrowUpRight],
                ["Lowest", Math.min(...values), ArrowDownRight],
                ["Readings", rows.length, Layers],
              ].map(([label, value, Icon], i) => (
                <section key={label}>
                  <div className="row">
                    {label}
                    <Icon />
                  </div>
                  <h1>
                    {value}{" "}
                    <em>{i === 3 ? (daily ? "/ 4" : "total") : "mg/dl"}</em>
                  </h1>
                </section>
              ))}
            </div>
            {daily ? (
              <section>
                <h2>Daily readings</h2>
                {slots.map((label, i) => {
                  const row = rows.find((r) => r.slot === i),
                    Icon = [Sunrise, Coffee, Sun, Moon][i];
                  return (
                    <div className="entry" key={label}>
                      <span>
                        <Icon />
                      </span>
                      <b>{label}</b>
                      {row ? (
                        <>
                          <h3>
                            {row.value} <em>mg/dl</em>
                          </h3>
                          <button
                            aria-label={"Edit " + label}
                            onClick={() => edit(row)}
                          >
                            <Pencil />
                          </button>
                          <button
                            aria-label={"Delete " + label}
                            onClick={() => remove(row)}
                          >
                            <Trash2 />
                          </button>
                        </>
                      ) : (
                        <button onClick={() => edit({ day, slot: i })}>
                          <Plus />
                          Add
                        </button>
                      )}
                    </div>
                  );
                })}
              </section>
            ) : (
              <Trend rows={rows} />
            )}
          </>
        )}
      </main>
      {item && <Editor item={item} close={() => edit(null)} done={done} />}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  sessionStorage.token ? <Dashboard /> : <Auth />,
);
