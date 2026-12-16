export const slots = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
];
export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });
export function dateError(day) {
  if (
    typeof day !== "string" ||
    !/^[1-9]\d{3}-\d\d-\d\d$/.test(day) ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  )
    return "Choose a valid date.";
  if (day > today()) return "Date cannot be in the future.";
}
export function validate({ day, slot, value }) {
  if (dateError(day)) return dateError(day);
  if (!Number.isInteger(slot) || !slots[slot]) return "Choose a time slot.";
  if (value == null || value === "") return "Please enter a glucose value.";
  if (!Number.isInteger(value) || value < 40 || value > 600)
    return "Enter a whole number between 40 and 600 mg/dl.";
}
export function range(day, period) {
  const start = day.slice(0, 7) + "-01";
  if (period === "daily") return [day, day];
  if (period === "month") return [start, day];
  const last = new Date(Date.parse(start) - 86400000)
    .toISOString()
    .slice(0, 10);
  return [last.slice(0, 7) + "-01", last];
}
