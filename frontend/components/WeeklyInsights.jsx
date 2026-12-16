import React, { useState, useEffect } from "react";
import { Sparkles } from "lucide-react";

import { api } from "../api.js";
import { format } from "../format.js";

export default function WeeklyInsights({ day, patient }) {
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
