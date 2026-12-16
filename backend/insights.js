import { slots } from "../shared/rules.js";

export function shift(day, delta) {
  return new Date(Date.parse(day) + delta * 86400000)
    .toISOString()
    .slice(0, 10);
}
function mean(rows) {
  return rows.length
    ? rows.reduce((sum, r) => sum + r.value, 0) / rows.length
    : null;
}
export function weekly(rows, day) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = shift(day, i - 6);
    const readings = rows.filter((r) => r.day === date);
    return {
      date,
      count: readings.length,
      average: mean(readings)?.toFixed(1) ?? null,
    };
  });
  const current = rows.filter((r) => r.day >= days[0].date && r.day <= day);
  const previous = rows.filter(
    (r) => r.day >= shift(day, -13) && r.day < days[0].date,
  );
  const average = mean(current),
    prior = mean(previous);
  const change =
    average === null || prior === null
      ? null
      : Number(((average / prior - 1) * 100).toFixed(1));
  const facts = [
    `You logged ${current.length} of 28 slots across ${days.filter((d) => d.count).length} days.`,
  ];
  if (average !== null)
    facts.push(`Your average was ${average.toFixed(1)} mg/dl.`);
  if (change !== null)
    facts.push(
      `Compared with the previous seven days (${prior.toFixed(1)} mg/dl), the average ${change === 0 ? "was unchanged after rounding" : (change > 0 ? "rose" : "fell") + " by " + Math.abs(change) + "%"}.`,
    );
  for (const [i, name] of slots.entries()) {
    const group = current.filter((r) => r.slot === i);
    if (group.length >= 2)
      facts.push(
        `${name} averaged ${mean(group).toFixed(1)} mg/dl across ${group.length} readings.`,
      );
  }
  return {
    days,
    count: current.length,
    average: average?.toFixed(1) ?? null,
    change,
    facts,
  };
}

// Only display sentences backed by the recorded values. The model selects
// highlights, and cannot introduce new numbers or medical recommendations.
export async function highlights(facts, model, request = fetch) {
  const fallback = {
    source: "Calculated summary",
    text: facts.slice(0, 3).join(" "),
  };
  if (!model || facts.length < 2) return fallback;
  try {
    const response = await request("http://127.0.0.1:11434/api/generate", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        format: "json",
        prompt:
          'Select the two most informative distinct facts for a weekly diary summary. Prefer changes and recurring patterns. Return only JSON {"indexes":[0,1]} using zero-based indexes. Facts: ' +
          JSON.stringify(facts),
      }),
    });
    if (!response.ok) return fallback;
    const { indexes } = JSON.parse((await response.json()).response);
    if (
      !Array.isArray(indexes) ||
      indexes.length !== 2 ||
      new Set(indexes).size !== 2 ||
      !indexes.every((i) => Number.isInteger(i) && i >= 0 && i < facts.length)
    )
      return fallback;
    return {
      source: "AI-selected highlights",
      text: indexes.map((i) => facts[i]).join(" "),
    };
  } catch {
    return fallback;
  }
}
