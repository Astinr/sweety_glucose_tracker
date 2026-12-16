import React, { useState, useEffect } from "react";
import {
  Users,
  LockKeyhole,
  Search,
  ArrowRight,
  ClipboardCheck,
  Clock3,
  RefreshCw,
} from "lucide-react";
import { slots, today } from "../../shared/rules.js";
import { api } from "../api.js";
import { format } from "../format.js";
import Dashboard from "./Dashboard.jsx";

export default function DoctorDashboard() {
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
