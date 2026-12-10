"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Mate, skinOf } from "./mate";

type Person = { id: string; name: string; color: string };
type Trip = { person: Person; dx: number; dy: number; key: number };

/** How long one kiss takes, start to finish, in milliseconds. Matches .kiss-trip in globals.css. */
const LENGTH = 3900;

/**
 * Press Kiss and one of the crew flies out to the middle of the screen,
 * grows big, blows you a kiss, then makes a finger heart before flying off.
 */
export function KissButton({ people }: { people: Person[] }) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const last = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function kiss(event: React.MouseEvent<HTMLButtonElement>) {
    if (!people.length || trip) return;
    // Someone different from last time, when there's a choice.
    const choices = people.length > 1 ? people.filter((p) => p.id !== last.current) : people;
    const person = choices[Math.floor(Math.random() * choices.length)];
    last.current = person.id;
    // Start the flight from the button itself.
    const box = event.currentTarget.getBoundingClientRect();
    setTrip({ person, dx: box.left + box.width / 2 - innerWidth / 2, dy: box.top + box.height / 2 - innerHeight / 2, key: Date.now() });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setTrip(null), LENGTH);
  }

  return (
    <>
      <button
        type="button"
        onClick={kiss}
        disabled={Boolean(trip)}
        className="flex h-14 items-center gap-1.5 rounded-full bg-[#f6d5dc] px-5 font-semibold text-[#8a2e45] shadow-sm transition-transform duration-300 hover:scale-105 active:scale-95 disabled:opacity-70"
      >
        <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.3 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.7 0 6 3.8 4.5 7.3C19.5 16.4 12 21 12 21z" /></svg>
        Kiss
      </button>
      <p className="sr-only" aria-live="polite">{trip ? `${trip.person.name} blows you a kiss` : ""}</p>
      {trip && createPortal(<Flight trip={trip} />, document.body)}
    </>
  );
}

function Flight({ trip }: { trip: Trip }) {
  const { person } = trip;
  const size = "min(64vw, 60vh, 320px)";
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[80] grid place-items-center">
      <div className="kiss-glow absolute inset-0" />
      <div
        key={trip.key}
        className="kiss-trip relative"
        style={{ width: size, height: size, "--dx": `${trip.dx}px`, "--dy": `${trip.dy}px` } as React.CSSProperties}
      >
        <Mate id={person.id} name={person.name} color={person.color} size="100%" label={false} />

        {/* puckered lips over the usual smile */}
        <svg viewBox="0 0 64 64" className="kiss-pucker absolute inset-0 size-full">
          <ellipse cx="32" cy="50" rx="5.5" ry="3.4" fill={skinOf(person.id, person.name)} />
          <path d="M32 47.6 Q29.2 46.6 29.4 49.2 Q29.6 51.6 32 52.4 Q34.4 51.6 34.6 49.2 Q34.8 46.6 32 47.6 Z" fill="#d9536f" />
          <path d="M29.8 49.6 Q32 50.4 34.2 49.6" fill="none" stroke="#9e2f48" strokeWidth=".7" strokeLinecap="round" />
        </svg>

        {/* hearts floating off the kiss */}
        {[0, 1, 2].map((i) => (
          <Heart key={i} className={`kiss-heart kiss-heart-${i} absolute`} />
        ))}

        {/* the finger heart: thumb and index finger crossed, with a little heart on top */}
        <div className="kiss-hand absolute" style={{ right: "-14%", top: "52%", width: "42%" }}>
          <FingerHeart skin={skinOf(person.id, person.name)} />
        </div>
      </div>
    </div>
  );
}

function Heart({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className}>
      <path d="M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.3 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.7 0 6 3.8 4.5 7.3C19.5 16.4 12 21 12 21z" fill="#ec5b7a" />
      <ellipse cx="7.5" cy="9" rx="2" ry="1.3" fill="#fff" opacity=".6" transform="rotate(-30 7.5 9)" />
    </svg>
  );
}

function FingerHeart({ skin }: { skin: string }) {
  const edge = "rgb(80 40 20 / .35)";
  return (
    <svg viewBox="0 0 40 52" className="w-full overflow-visible drop-shadow-md">
      {/* index finger, then the thumb crossing over it */}
      <path d="M15 30 L21 12" stroke={edge} strokeWidth="8.4" strokeLinecap="round" />
      <path d="M15 30 L21 12" stroke={skin} strokeWidth="7" strokeLinecap="round" />
      {/* fist with curled fingers */}
      <rect x="7" y="26" width="24" height="22" rx="9" fill={skin} stroke={edge} strokeWidth="1.2" />
      <path d="M10 33 Q14 31.5 18 33 M10 38.5 Q14 37 18 38.5 M10 44 Q14 42.5 18 44" fill="none" stroke={edge} strokeWidth="1.1" strokeLinecap="round" />
      <path d="M29 31 L19 13" stroke={edge} strokeWidth="8.4" strokeLinecap="round" />
      <path d="M29 31 L19 13" stroke={skin} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="19.6" cy="12.6" rx="2.2" ry="1.6" fill="#fff" opacity=".45" />
      {/* the little heart, popping up between the fingertips */}
      <g className="kiss-mini">
        <path d="M20 9 s-6-3.6-7.4-7.2C11.4-1 13.2-4 16-4c1.6 0 2.9.9 4 2.4 1.1-1.5 2.4-2.4 4-2.4 2.8 0 4.6 3 3.4 5.8C26 5.4 20 9 20 9z" fill="#ec5b7a" />
      </g>
    </svg>
  );
}
