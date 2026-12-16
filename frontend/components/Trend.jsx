import React, { useRef, useState } from "react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import { slots } from "../../shared/rules.js";

const mean = (rows) =>
  rows.length ? rows.reduce((sum, r) => sum + r.value, 0) / rows.length : null;
const display = (n) => (n == null ? "—" : Number(n.toFixed(1)));
const format = (day) =>
  new Date(day + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function Details({ active, label, days, slot }) {
  const point = days.find((d) => d.date === label);
  if (!active || !point) return null;
  return (
    <div className="trend-tip">
      <b>{format(point.date)}</b>
      {slots.map((name, i) => (
        <div key={name} className={slot === i ? "chosen" : ""}>
          {name}
          <b>{point.entries.find((r) => r.slot === i)?.value ?? "—"}</b>
        </div>
      ))}
      <div>
        Daily average<b>{mean(point.entries)?.toFixed(1) ?? "—"}</b>
      </div>
    </div>
  );
}

async function downloadChart(svg, title, description, filename) {
  const copy = svg.cloneNode(true);
  copy
    .querySelectorAll(".recharts-tooltip-cursor,.recharts-active-dot")
    .forEach((n) => n.remove());
  const { width, height } = svg.getBoundingClientRect();
  copy.setAttribute("width", width);
  copy.setAttribute("height", height);
  copy.setAttribute("font-family", "Arial");
  const image = new Image();
  image.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 2 * (width + 40);
  canvas.height = 2 * (height + 110);
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width + 40, height + 110);
  ctx.fillStyle = "#095f55";
  ctx.font = "bold 17px Arial";
  ctx.fillText(title, 20, 30, width);
  ctx.font = "13px Arial";
  ctx.fillText(description, 20, 56, width);
  ctx.drawImage(image, 20, 76, width, height);
  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export default function Trend({ rows, dates }) {
  const [slot, select] = useState(-1);
  const [error, fail] = useState("");
  const chart = useRef(null);
  const [start, end] = dates;
  const series = slot < 0 ? rows : rows.filter((r) => r.slot === slot);
  const days = Array.from({ length: Number(end.slice(-2)) }, (_, i) => {
    const date = start.slice(0, 8) + String(i + 1).padStart(2, "0");
    const entries = rows.filter((r) => r.day === date);
    return {
      date,
      entries,
      value:
        slot < 0
          ? mean(entries)
          : (entries.find((r) => r.slot === slot)?.value ?? null),
    };
  });
  const values = days.map((d) => d.value).filter((v) => v != null);
  const high = Math.max(...values),
    low = Math.min(...values),
    average = mean(series);
  const title = slot < 0 ? "Daily averages" : slots[slot];
  const marks = low === high ? "#087565" : null;
  function save() {
    fail("");
    downloadChart(
      chart.current.querySelector("svg.recharts-surface"),
      title + " · " + format(start) + " – " + format(end),
      "mg/dl    Average " +
        average.toFixed(1) +
        "    High " +
        display(high) +
        "    Low " +
        display(low),
      "sweety-" + start + "-" + end + "-" + (slot < 0 ? "all" : slot) + ".png",
    ).catch(() => fail("Could not download this chart. Please try again."));
  }
  return (
    <section className="trend">
      <div className="row">
        <h2>
          Glucose trend <em>mg/dl</em>
        </h2>
        <button
          onClick={save}
          disabled={!values.length}
          aria-label="Download chart as PNG"
        >
          <Download /> PNG
        </button>
      </div>
      <div
        role="group"
        aria-label="Filter chart by time slot"
        className="trend-filters"
      >
        {["All readings", ...slots].map((s, i) => (
          <button
            key={s}
            aria-pressed={slot === i - 1}
            onClick={() => select(i - 1)}
          >
            {s}
          </button>
        ))}
      </div>
      {!values.length ? (
        <p>No readings for this slot in the selected period.</p>
      ) : (
        <>
          <div className="trend-meta" aria-live="polite">
            <b>{title}</b>
            <div>Average {average.toFixed(1)}</div>
            <div>High {display(high)}</div>
            <div>Low {display(low)}</div>
          </div>
          <div className="trend-plot" ref={chart} key={slot}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={days}
                margin={{ top: 15, right: 14, left: 0, bottom: 0 }}
                accessibilityLayer
              >
                <defs>
                  <linearGradient id="glucose-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#16af91" stopOpacity=".3" />
                    <stop
                      offset="100%"
                      stopColor="#16af91"
                      stopOpacity=".015"
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#dcebe7"
                  vertical={false}
                  strokeDasharray="3 5"
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={(d) => format(d).split(" ")[0]}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  fontSize={12}
                  minTickGap={18}
                  interval="preserveStartEnd"
                />
                <YAxis
                  width={38}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  domain={[
                    (min) => Math.max(0, Math.floor((min - 5) / 5) * 5),
                    (max) => Math.ceil((max + 5) / 5) * 5,
                  ]}
                />
                <Tooltip
                  content={<Details days={days} slot={slot} />}
                  cursor={{ stroke: "#58988a", strokeDasharray: "4 4" }}
                  isAnimationActive={false}
                  filterNull={false}
                />
                <ReferenceLine
                  y={average}
                  stroke="#50776f"
                  strokeDasharray="6 4"
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  baseValue="dataMin"
                  stroke="#087565"
                  strokeWidth={2.6}
                  fill="url(#glucose-fill)"
                  isAnimationActive={false}
                  activeDot={{
                    r: 6,
                    fill: "#095f55",
                    stroke: "white",
                    strokeWidth: 2,
                  }}
                  dot={({ cx, cy, payload, index }) =>
                    payload.value == null ? (
                      <g key={index} />
                    ) : (
                      <circle
                        key={index}
                        cx={cx}
                        cy={cy}
                        r={
                          payload.value === high || payload.value === low
                            ? 5
                            : 3.3
                        }
                        fill={
                          marks ||
                          (payload.value === high
                            ? "#c96a32"
                            : payload.value === low
                              ? "#5864bd"
                              : "#087565")
                        }
                        stroke="white"
                        strokeWidth={1.6}
                      />
                    )
                  }
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <em>
            Hover or tap a day for details. Filters apply only to this chart.
          </em>
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </section>
  );
}
