"use client";

import { useState } from "react";
import type { Schedule } from "@/lib/availability";

const DAYS = [["M", "Monday"], ["T", "Tuesday"], ["W", "Wednesday"], ["T", "Thursday"], ["F", "Friday"], ["S", "Saturday"], ["S", "Sunday"]];

export function ScheduleFields({ value, defaultLabel }: { value: Schedule | null; defaultLabel?: string }) {
  const [mode, setMode] = useState(value ? (value.days.length ? "hours" : "none") : defaultLabel ? "default" : "hours");
  const modes = [
    ...(defaultLabel ? [["default", defaultLabel]] : []),
    ["hours", "Set hours"],
    ["none", "No fixed hours"],
  ];
  const shown = value?.days.length ? value : { days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00" };
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        {modes.map(([id, label]) => (
          <label key={id} className="flex min-h-9 items-center gap-3">
            <input type="radio" name="mode" value={id} checked={mode === id} onChange={() => setMode(id)} className="size-4 accent-accent" />
            {label}
          </label>
        ))}
      </div>
      {mode === "hours" && (
        <div className="flex flex-wrap items-end gap-4">
          <fieldset className="flex w-full max-w-xs min-w-0 gap-1">
            <legend className="sr-only">Work days</legend>
            {DAYS.map(([short, long], i) => (
              <label key={long} className="choice relative !m-0 !min-w-0 flex-1 !px-0">
                <input type="checkbox" name="days" value={i + 1} defaultChecked={shown.days.includes(i + 1)} className="sr-only" aria-label={long} />
                {short}
              </label>
            ))}
          </fieldset>
          <div className="flex min-w-0 items-center gap-2">
            <input type="time" name="start" defaultValue={shown.start} aria-label="Work starts" className="field" required />
            <span>to</span>
            <input type="time" name="end" defaultValue={shown.end} aria-label="Work ends" className="field" required />
          </div>
        </div>
      )}
    </div>
  );
}
