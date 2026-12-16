import React, { useState } from "react";
import { X } from "lucide-react";
import { slots, validate } from "../../shared/rules.js";

export default function ReadingForm({ item, close, done, api }) {
  const [error, fail] = useState("");
  async function save(e) {
    e.preventDefault();
    const { day, slot, value } = Object.fromEntries(new FormData(e.target));
    const body = {
      day,
      slot: Number(slot),
      value: value === "" ? null : Number(value),
    };
    const errorMessage = validate(body);
    if (errorMessage) return fail(errorMessage);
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
