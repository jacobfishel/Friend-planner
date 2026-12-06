import "server-only";

const DAY = 86_400;
const USGS = "https://partnerships.nationalmap.gov/arcgis/rest/services/USGSTrails/MapServer/0/query";
export const SEARCH_MILES = 25;

export type Alert = { id: string; title: string; description: string; category: string; url: string };

/** Current closures and hazards. null means the Park Service couldn't be reached. */
export async function parkAlerts(park: string): Promise<Alert[] | null> {
  try {
    const response = await fetch(
      `https://developer.nps.gov/api/v1/alerts?parkCode=${park}&limit=20`,
      {
        headers: { "X-Api-Key": process.env.NPS_API_KEY || "DEMO_KEY" },
        next: { revalidate: 3 * 3600 },
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!response.ok) return null;
    const { data } = (await response.json()) as { data: Alert[] };
    const rank = ["Park Closure", "Danger", "Caution", "Information"];
    return data.sort((a, b) => rank.indexOf(a.category) - rank.indexOf(b.category));
  } catch {
    return null;
  }
}

export type FoundTrail = { name: string; label: string; miles: number };
export type TrailSearch = { place: string; lat: number; lng: number; trails: FoundTrail[] };

const SHORTHAND: [RegExp, string][] = [
  [/\bANST\b/, "Appalachian Trail"],
  [/\bMST\b/, "Mountains to Sea Trail"],
  [/\bPCNST\b/, "Pacific Crest Trail"],
  [/\bCDNST\b/, "Continental Divide Trail"],
  [/\bNRT\b/, "National Recreation Trail"],
  [/\bNST\b/, "National Scenic Trail"],
];

/** Agency records are often shouted and abbreviated. Make them readable. */
function readable(raw: string) {
  const name = SHORTHAND.reduce((s, [from, to]) => s.replace(from, to), raw.trim());
  return raw === raw.toUpperCase()
    ? name
        .toLowerCase()
        .replace(/(^|[\s(/-])([a-z])/g, (_, a, b) => a + b.toUpperCase())
        .replace(/ To /g, " to ")
    : name;
}

const near = (lat: number, lng: number) => ({
  geometry: `${lng},${lat}`,
  geometryType: "esriGeometryPoint",
  inSR: "4326",
  distance: String(SEARCH_MILES * 1609),
  units: "esriSRUnit_Meter",
});

/** Finds a US place, then totals the official trail mileage around it. */
export async function searchTrails(text: string): Promise<TrailSearch | "not-found" | "offline"> {
  try {
    const geo = await fetch(
      `https://nominatim.openstreetmap.org/search?${new URLSearchParams({
        q: text.trim().toLowerCase(), format: "jsonv2", countrycodes: "us", limit: "1",
      })}`,
      {
        headers: { "User-Agent": "Trailmates/1.0", "Accept-Language": "en-US" },
        next: { revalidate: 30 * DAY },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!geo.ok) return "offline";
    const [hit] = (await geo.json()) as { lat: string; lon: string; display_name: string }[];
    if (!hit) return "not-found";
    const lat = Number(Number(hit.lat).toFixed(3));
    const lng = Number(Number(hit.lon).toFixed(3));

    const response = await fetch(
      `${USGS}?${new URLSearchParams({
        ...near(lat, lng),
        where: "name IS NOT NULL AND (hikerpedestrian IS NULL OR hikerpedestrian <> 'N')",
        groupByFieldsForStatistics: "name",
        outStatistics: JSON.stringify([
          { statisticType: "sum", onStatisticField: "lengthmiles", outStatisticFieldName: "miles" },
        ]),
        orderByFields: "SUM(lengthmiles) DESC",
        returnGeometry: "false",
        f: "json",
      })}`,
      { next: { revalidate: 7 * DAY }, signal: AbortSignal.timeout(12_000) },
    );
    const body = response.ok ? await response.json() : null;
    if (!body?.features) return "offline";
    const trails = (body.features as { attributes: { name: string; miles: number | null } }[])
      .map(({ attributes: a }) => ({ name: a.name, label: readable(a.name), miles: a.miles ?? 0 }))
      .filter((t) => t.label && t.miles >= 4 && !/^(unnamed|unknown|no name)/i.test(t.label))
      .slice(0, 30);
    return { place: hit.display_name.split(", ").slice(0, 3).join(", "), lat, lng, trails };
  } catch {
    return "offline";
  }
}

/** The mapped line of one trail, as GeoJSON. */
export async function trailLine(name: string, lat: number, lng: number): Promise<GeoJSON.FeatureCollection | null> {
  try {
    const response = await fetch(
      `${USGS}?${new URLSearchParams({
        ...near(lat, lng),
        where: `name = '${name.replaceAll("'", "''")}'`,
        outFields: "name",
        outSR: "4326",
        maxAllowableOffset: "0.0002",
        geometryPrecision: "5",
        f: "geojson",
      })}`,
      { next: { revalidate: 7 * DAY }, signal: AbortSignal.timeout(12_000) },
    );
    const body = response.ok ? await response.json() : null;
    return body?.features?.length ? body : null;
  } catch {
    return null;
  }
}
