import Trend from "./Trend";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Users,
  UserRound,
  Mail,
  ShieldCheck,
  LockKeyhole,
  Search,
  ArrowRight,
  ClipboardCheck,
  Clock3,
  RefreshCw,
  Droplet,
  Eye,
  EyeOff,
  Sparkles,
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
} from "lucide-react";
import { slots, today, range } from "./rules";
import ReadingForm from "./ReadingForm";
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
function LoginBackground() {
  const trace =
    "M0 100 H105 q12 0 20 -10 t20 0 t20 10 h24 l10 15 17 -80 19 113 15 -48 h20 q12 0 24 -16 t26 0 t22 16 H970 q14 0 23 -10 t20 0 t20 10 h27 l10 13 16 -72 18 102 16 -43 h20 q10 0 23 -16 t26 0 t23 16 H1400";
  return (
    <div className="login-art" aria-hidden="true">
      <svg
        className="heartbeat"
        viewBox="0 0 1400 200"
        preserveAspectRatio="none"
      >
        <path d={trace} />
        <path className="signal" d={trace} pathLength="100" />
      </svg>
      <Plus className="symbol cross-one" />
      <Droplet className="symbol drop-one" />
      <Plus className="symbol cross-two" />
      <Droplet className="symbol drop-two" />
      <Plus className="symbol cross-three" />
      <Plus className="symbol cross-four" />
    </div>
  );
}
function PasswordField({ signup, confirm = false }) {
  const [visible, toggle] = useState(false);
  const name = confirm ? "confirmPassword" : "password";
  const action =
    (visible ? "Hide " : "Show ") +
    (confirm ? "confirmation password" : "password");
  return (
    <div className="password-field">
      <label htmlFor={name}>
        {confirm ? (
          <ShieldCheck aria-hidden="true" />
        ) : (
          <LockKeyhole aria-hidden="true" />
        )}
        {confirm ? "Confirm password" : "Password"}
      </label>
      <div>
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={signup ? "new-password" : "current-password"}
          spellCheck={false}
          autoCapitalize="none"
          required
          minLength={confirm ? undefined : 8}
          placeholder={
            confirm
              ? "Re-enter your password"
              : signup
                ? "At least 8 characters"
                : "Enter your password"
          }
        />
        <button
          type="button"
          aria-label={action}
          title={action}
          aria-controls={name}
          onClick={() => toggle(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}
function Auth() {
  const [signup, switchMode] = useState(false),
    [error, fail] = useState("");
  async function submit(e) {
    e.preventDefault();
    const { confirmPassword, ...credentials } = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    if (signup && confirmPassword !== credentials.password) {
      e.currentTarget.elements.confirmPassword.focus();
      return fail("Passwords do not match. Please re-enter your password.");
    }
    try {
      const data = await api(
        signup ? "/register" : "/login",
        "POST",
        credentials,
      );
      Object.assign(sessionStorage, data);
      location.reload();
    } catch (err) {
      fail(err.message);
    }
  }
  return (
    <article>
      <LoginBackground />
      <form onSubmit={submit} onInput={() => fail("")}>
        <Brand />
        <div>
          <h1>{signup ? "Create account" : "Welcome back"}</h1>
          <p className="auth-tagline">Track your glucose. Spot patterns over time.</p>
        </div>
        {signup && (
          <div className="auth-field">
            <label htmlFor="full-name">
              <UserRound aria-hidden="true" />
              Full name
            </label>
            <input
              id="full-name"
              required
              name="name"
              autoComplete="name"
              placeholder="Enter your full name"
            />
          </div>
        )}
        <div className="auth-field">
          <label htmlFor="email">
            <Mail aria-hidden="true" />
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
        </div>
        <PasswordField key={signup ? "new" : "current"} signup={signup} />
        {signup && <PasswordField signup confirm />}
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
function DoctorDashboard() {
  const [patients, setPatients] = useState(null),
    [selected, select] = useState(null);
  const [search, filter] = useState(""),
    [error, fail] = useState(""),
    [version, reload] = useState(0);
  useEffect(() => {
    let active = true;
    api("/patients")
      .then((list) => {
        if (active) setPatients(list);
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [version]);
  const list = patients ?? [];
  const matches = list.filter((p) =>
    (p.name + " #" + p.id).toLowerCase().includes(search.trim().toLowerCase()),
  );
  const patient = matches.find((p) => p.id === selected) ?? matches[0];
  const recorded = list.reduce((n, p) => n + p.recorded, 0);
  const total = list.length * 4;
  function refresh() {
    fail("");
    setPatients(null);
    reload((n) => n + 1);
  }
  function open(id) {
    select(id);
    requestAnimationFrame(() =>
      document.getElementById("patient-report")?.focus(),
    );
  }
  return (
    <>
      <main className="doctor">
        <div className="row greeting">
          <div>
            <h1>Welcome, {sessionStorage.name}</h1>
            <p>Patient overview · {format(today())}</p>
          </div>
          <div className="read-only">
            <LockKeyhole /> Read only
          </div>
        </div>
        {error ? (
          <div>
            <small role="alert">{error}</small>
            <button onClick={refresh}>Retry</button>
          </div>
        ) : !patients ? (
          <p>Loading patients…</p>
        ) : !list.length ? (
          <p>No patients assigned yet.</p>
        ) : (
          <>
            <section className="census" aria-label="Today's overview">
              {[
                [Users, "Assigned patients", list.length],
                [ClipboardCheck, "Readings today", recorded + " / " + total],
                [Clock3, "Slots remaining", total - recorded],
              ].map(([Icon, label, value]) => (
                <div key={label}>
                  <Icon />
                  <div>
                    {label}
                    <b>{value}</b>
                  </div>
                </div>
              ))}
            </section>
            <div className="row directory">
              <h2>My patients</h2>
              <div className="doctor-tools">
                <label>
                  <Search />
                  <input
                    type="search"
                    aria-label="Search patients"
                    placeholder="Search patients"
                    value={search}
                    onChange={(e) => filter(e.target.value)}
                  />
                </label>
                <button
                  title="Refresh patient data"
                  aria-label="Refresh patient data"
                  onClick={refresh}
                >
                  <RefreshCw />
                </button>
              </div>
            </div>
            <div className="patient-list">
              {matches.map((p) => (
                <button
                  type="button"
                  className="patient-card"
                  key={p.id}
                  aria-pressed={patient?.id === p.id}
                  onClick={() => open(p.id)}
                >
                  <div className="identity">
                    <div className="initials" aria-hidden="true">
                      {p.name
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()}
                    </div>
                    <b>{p.name}</b>
                    <em>#{p.id}</em>
                    <div className="view-report">
                      View report <ArrowRight />
                    </div>
                  </div>
                  <div className="row progress-title">
                    Today’s readings<b>{p.recorded} / 4</b>
                  </div>
                  <div className="segments" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => (
                      <i key={i} className={i < p.recorded ? "filled" : ""} />
                    ))}
                  </div>
                  <div className="latest">
                    {p.day ? (
                      <>
                        <b>{p.value} mg/dl</b> · {slots[p.slot]} ·{" "}
                        {p.day === today() ? "Today" : format(p.day)}
                      </>
                    ) : (
                      "No readings yet"
                    )}
                  </div>
                </button>
              ))}
            </div>
            {!matches.length && (
              <p role="status">No matching patients. Try another name or ID.</p>
            )}
            {patient && (
              <h2 id="patient-report" tabIndex={-1}>
                {patient.name} · Glucose report
              </h2>
            )}
          </>
        )}
      </main>
      {patient && !error && <Dashboard key={patient.id} patient={patient.id} />}
    </>
  );
}

function WeeklyInsights({ day, patient }) {
  const [week, setWeek] = useState(null),
    [summary, setSummary] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const path = "/insights?day=" + day + (patient ? "&patient=" + patient : "");
  useEffect(() => {
    let active = true;
    api(path)
      .then((data) => active && setWeek(data))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [path]);
  async function generate() {
    setBusy(true);
    setError("");
    try {
      setSummary(await api(path, "POST"));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!week) return error ? <small role="alert">{error}</small> : null;
  if (!week.count) return null;
  return (
    <section className="insights">
      <h2>
        <Sparkles /> Weekly insights
      </h2>
      <p>
        {format(week.days[0].date)} – {format(day)}
      </p>
      <div className="week-grid">
        <div>
          <h1>
            {week.average} <em>mg/dl</em>
          </h1>
          <p>
            {week.change === null
              ? "No previous week to compare"
              : week.change === 0
                ? "Unchanged from the previous week"
                : Math.abs(week.change) +
                  "% " +
                  (week.change > 0 ? "higher" : "lower") +
                  " than the previous week"}
          </p>
          <b>{week.count} of 28 slots recorded</b>
          <progress aria-label="Slots recorded" max="28" value={week.count} />
        </div>
        <div className="week-bars" aria-label="Daily averages in mg/dl">
          {week.days.map((d) => (
            <div
              key={d.date}
              title={format(d.date) + " · " + d.count + " readings"}
            >
              <b>{d.average ?? "–"}</b>
              <div
                style={{
                  height:
                    ((Number(d.average) /
                      Math.max(...week.days.map((v) => Number(v.average)))) *
                      64 || 2) + "px",
                  opacity: d.average ? 1 : 0.18,
                }}
              />
              {format(d.date).split(" ")[0]}
            </div>
          ))}
        </div>
      </div>
      {!patient && (
        <div className="summary" aria-live="polite">
          {summary ? (
            <>
              <b>{summary.source}</b>
              <p>{summary.text}</p>
              {week.aiEnabled && summary.source === "Calculated summary" && (
                <em>Local AI unavailable. Showing calculated figures.</em>
              )}
            </>
          ) : (
            <>
              <button disabled={busy} onClick={generate}>
                <Sparkles />
                {busy
                  ? "Preparing summary…"
                  : week.aiEnabled
                    ? "Generate AI highlights"
                    : "Show weekly summary"}
              </button>
              <em>
                {week.aiEnabled
                  ? "Uses weekly statistics with your local Ollama model."
                  : "Calculated from your recorded readings."}
              </em>
            </>
          )}
          {error && <small role="alert">{error}</small>}
        </div>
      )}
    </section>
  );
}
function Dashboard({ patient }) {
  const [day, date] = useState(today),
    [period, tab] = useState("daily"),
    [report, set] = useState(null);
  const rows = report?.rows;
  const [item, edit] = useState(null),
    [version, refresh] = useState(0),
    [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    set(null);
    fail("");
    api(
      "/reports?day=" +
        day +
        "&period=" +
        period +
        (patient ? "&patient=" + patient : ""),
    )
      .then((data) => active && set(data))
      .catch((e) => active && fail(e.message));
    return () => {
      active = false;
    };
  }, [day, period, version, patient]);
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
  const daily = period === "daily";
  const free = slots.findIndex((_, i) => !rows?.some((r) => r.slot === i));
  return (
    <>
      <main>
        {!patient && (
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
        )}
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
            <p>
              {patient
                ? "Choose another date to view this patient’s readings."
                : "Add a reading or choose another date to see your report."}
            </p>
          </section>
        ) : (
          <>
            <div className="stats">
              {[
                ["Average", report.average, Activity],
                ["Highest", report.highest, ArrowUpRight],
                ["Lowest", report.lowest, ArrowDownRight],
                ["Readings", report.count, Layers],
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
                          {!patient && (
                            <>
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
                          )}
                        </>
                      ) : patient ? (
                        <em>No reading</em>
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
              <Trend rows={rows} dates={range(day, period)} />
            )}
          </>
        )}
        {daily && rows && (
          <WeeklyInsights
            patient={patient}
            key={day + "-" + version}
            day={day}
          />
        )}
      </main>
      {item && (
        <ReadingForm
          api={api}
          item={item}
          close={() => edit(null)}
          done={done}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  sessionStorage.token ? (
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
      {sessionStorage.role === "doctor" ? <DoctorDashboard /> : <Dashboard />}
    </>
  ) : (
    <Auth />
  ),
);
