// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ReadingForm from "../components/ReadingForm";

afterEach(cleanup);

const day = "2024-02-29";
function setup(item = { day, slot: 0 }) {
  const user = userEvent.setup();
  const props = {
    item,
    api: vi.fn().mockResolvedValue({}),
    done: vi.fn(),
    close: vi.fn(),
  };
  render(<ReadingForm {...props} />);
  return {
    ...props,
    user,
    date: screen.getByLabelText("Date"),
    slot: screen.getByRole("combobox", { name: "Time slot" }),
    value: screen.getByRole("spinbutton", { name: "Glucose (mg/dl)" }),
    save: () =>
      user.click(screen.getByRole("button", { name: "Save reading" })),
  };
}

test("opens on the selected date with all four meal slots", () => {
  const form = setup();
  expect(form.date.value).toBe(day);
  expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
    "Morning (fasting)",
    "After breakfast",
    "After lunch",
    "After dinner",
  ]);
});

test.each([
  ["", /please enter a glucose value/i],
  ["39", /whole number between 40 and 600/i],
  ["601", /whole number between 40 and 600/i],
  ["100.5", /whole number between 40 and 600/i],
])(
  "blocks invalid glucose value '%s' before submitting",
  async (value, message) => {
    const form = setup();
    if (value) await form.user.type(form.value, value);
    await form.save();
    expect(screen.getByRole("alert").textContent).toMatch(message);
    expect(form.api).not.toHaveBeenCalled();
  },
);

test("rejects future dates", async () => {
  const form = setup();
  fireEvent.change(form.date, { target: { value: "2999-01-01" } });
  await form.user.type(form.value, "120");
  await form.save();
  expect(screen.getByRole("alert").textContent).toMatch(/future/i);
  expect(form.api).not.toHaveBeenCalled();
});

test.each([40, 120, 600])(
  "adds an After lunch reading of %i",
  async (value) => {
    const form = setup();
    await form.user.selectOptions(form.slot, "After lunch");
    await form.user.type(form.value, String(value));
    await form.save();
    expect(form.api).toHaveBeenCalledWith("/readings", "POST", {
      day,
      slot: 2,
      value,
    });
    expect(form.done).toHaveBeenCalledWith(day);
  },
);

test("prefills and updates an existing reading", async () => {
  const form = setup({ id: 7, day, slot: 3, value: 108 });
  expect(form.value.value).toBe("108");
  expect(form.slot.value).toBe("3");
  await form.user.clear(form.value);
  await form.user.type(form.value, "112");
  await form.save();
  expect(form.api).toHaveBeenCalledWith("/readings/7", "PUT", {
    day,
    slot: 3,
    value: 112,
  });
  expect(form.done).toHaveBeenCalledWith(day);
});

test.each([
  "After lunch already has a reading for this date.",
  "You can add only 4 readings per day.",
])("displays API error and allows correction: %s", async (message) => {
  const form = setup({ day, slot: 2, value: 110 });
  form.api.mockRejectedValueOnce(new Error(message));
  await form.save();
  expect(screen.getByRole("alert").textContent).toBe(message);
  expect(form.done).not.toHaveBeenCalled();
  expect(form.value.value).toBe("110");
});

test("closes without submitting", async () => {
  const form = setup();
  await form.user.click(screen.getByRole("button", { name: "Close" }));
  expect(form.close).toHaveBeenCalledTimes(1);
  expect(form.api).not.toHaveBeenCalled();
});
