import type { Motif } from "@/lib/routes";

export type Art = Motif | "evening" | "calm";

/** Landscape photos from Unsplash (free to use), picked for each kind of place. */
const PHOTOS: Record<Art, string[]> = {
  peaks: ["1464822759023-fed622ff2c3b", "1506905925346-21bda4d32df4", "1454496522488-7a8e488e8606", "1483728642387-6c3bdd6c93e5"],
  lake: ["1501785888041-af3ef285b470", "1439066615861-d1af74d74000"],
  forest: ["1441974231531-c6227db76b6e", "1447752875215-b2761acb3c5d", "1433086966358-54859d0ed716"],
  coast: ["1507525428034-b723cf961d3e", "1505142468610-359e7d316be0", "1474524955719-b9f87c50ce47"],
  canyon: ["1500530855697-b586d89ba3ee", "1508739773434-c26b3d09e071", "1445308394109-4ec2920981b1"],
  evening: ["1478131143081-80f7f84ca84d", "1504280390367-361c6d9f38f4"],
  calm: ["1500534314209-a25ddb2bd429"],
};

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function photoUrl(motif: Art, seed: string, width = 1200) {
  const list = PHOTOS[motif];
  const id = list[hash(seed) % list.length];
  return `https://images.unsplash.com/photo-${id}?w=${width}&q=70&auto=format&fit=crop`;
}

/** A landscape photo. The same seed always picks the same photo. */
export function CoverArt({ motif, seed, className = "", width }: { motif: Art; seed: string; className?: string; width?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- plain img keeps remote photos simple
    <img
      src={photoUrl(motif, seed, width)}
      alt=""
      loading="lazy"
      decoding="async"
      className={`bg-raised object-cover ${className}`}
    />
  );
}
