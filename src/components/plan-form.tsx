"use client";

import { useState } from "react";
import { createPlan } from "@/app/actions";
import { Form, Submit } from "./client";

type Initial = {
  kind: "trip" | "hangout"; title: string; start: string; end: string; time: string; trail: string;
  found?: { name: string; lat: string; lng: string; source: string };
};

export function PlanForm({ groupId, initial, trails }: {
  groupId: string; initial: Initial; trails: { slug: string; name: string; region: string }[];
}) {
  const [kind, setKind] = useState(initial.kind);
  const trip = kind === "trip";
  return (
    <Form action={createPlan} className="max-w-xl space-y-6">
      <input type="hidden" name="group" value={groupId} />
      <fieldset className="flex">
        <legend className="sr-only">Kind of plan</legend>
        {(["trip", "hangout"] as const).map((k) => (
          <label key={k} className="choice">
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
            {k === "trip" ? "Trip" : "Hangout"}
          </label>
        ))}
      </fieldset>
      <label className="block"><span className="label">Name</span>
        <input name="title" required maxLength={80} defaultValue={initial.title} className="field" /></label>
      <div className="grid grid-cols-2 gap-4">
        <label><span className="label">{trip ? "First day" : "Date"}</span>
          <input type="date" name="start" required defaultValue={initial.start} className="field" /></label>
        {trip ? (
          <label key="end"><span className="label">Last day</span>
            <input type="date" name="end" required defaultValue={initial.end} className="field" /></label>
        ) : (
          <label key="time"><span className="label">Time</span>
            <input type="time" name="time" defaultValue={initial.time} className="field" /></label>
        )}
      </div>
      {trip && (initial.found ? (
        <div>
          <span className="label">Trail</span>
          <p>{initial.found.name}</p>
          <input type="hidden" name="trailName" value={initial.found.name} />
          <input type="hidden" name="trailSource" value={initial.found.source} />
          <input type="hidden" name="lat" value={initial.found.lat} />
          <input type="hidden" name="lng" value={initial.found.lng} />
        </div>
      ) : (
        <label className="block"><span className="label">Trail</span>
          <select name="trail" defaultValue={initial.trail} className="field">
            <option value="">Decide later</option>
            {trails.map((t) => <option key={t.slug} value={t.slug}>{t.name}, {t.region}</option>)}
          </select></label>
      ))}
      <label className="block"><span className="label">{trip ? "Meeting place" : "Where"}</span>
        <input name="place" maxLength={120} className="field" /></label>
      <label className="block"><span className="label">Notes</span>
        <textarea name="notes" rows={4} maxLength={4000} className="field" /></label>
      <Submit>Add to plans</Submit>
    </Form>
  );
}
