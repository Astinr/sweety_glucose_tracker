import React, { useState, useEffect } from "react";
import {
  Plus,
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
import { slots, today, range } from "../../shared/rules.js";
import { api } from "../api.js";
import { format } from "../format.js";
import WeeklyInsights from "./WeeklyInsights.jsx";
import Trend from "./Trend.jsx";
import ReadingForm from "./ReadingForm.jsx";

export default function Dashboard({ patient }) {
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
