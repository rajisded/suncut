import { getPosition } from "suncalc";
import { DateTime } from "luxon";

export const cities = {
  "New York": [40.7128, -74.006, "America/New_York"],
  London: [51.5074, -0.1278, "Europe/London"],
  Mumbai: [19.076, 72.8777, "Asia/Kolkata"],
  Delhi: [28.61, 77.21, "Asia/Kolkata"],
  Bengaluru: [12.97, 77.59, "Asia/Kolkata"],
  Dubai: [25.2, 55.27, "Asia/Dubai"],
  Singapore: [1.35, 103.82, "Asia/Singapore"],
  "Hong Kong": [22.32, 114.17, "Asia/Hong_Kong"],
  Tokyo: [35.68, 139.69, "Asia/Tokyo"],
  Sydney: [-33.87, 151.21, "Australia/Sydney"],
  Melbourne: [-37.81, 144.96, "Australia/Melbourne"],
  Auckland: [-36.85, 174.76, "Pacific/Auckland"],
  Paris: [48.8566, 2.3522, "Europe/Paris"],
  Berlin: [52.52, 13.405, "Europe/Berlin"],
  Lisbon: [38.72, -9.14, "Europe/Lisbon"],
  Amsterdam: [52.37, 4.9, "Europe/Amsterdam"],
  Stockholm: [59.33, 18.07, "Europe/Stockholm"],
  "Cape Town": [-33.92, 18.42, "Africa/Johannesburg"],
  Vancouver: [49.28, -123.12, "America/Vancouver"],
  Toronto: [43.65, -79.38, "America/Toronto"],
  "San Francisco": [37.77, -122.42, "America/Los_Angeles"],
  "Los Angeles": [34.05, -118.24, "America/Los_Angeles"],
  Chicago: [41.88, -87.63, "America/Chicago"],
  Seattle: [47.61, -122.33, "America/Los_Angeles"],
  "Mexico City": [19.43, -99.13, "America/Mexico_City"],
  "São Paulo": [-23.55, -46.63, "America/Sao_Paulo"],
};
export const defaults = {
  city: "New York",
  lat: 40.7128,
  lon: -74.006,
  zone: "America/New_York",
  date: "2026-02-15",
  minute: 795,
  face: 180,
  width: 5.4,
  depth: 4.2,
  opening: 3.2,
  sill: 0.4,
  head: 2.6,
  block: 0,
  gap: 12,
};
export const step = 5;
export function day(s) {
  const start = DateTime.fromISO(s.date, { zone: s.zone }).startOf("day");
  if (!start.isValid || start.toISODate() !== s.date)
    throw Error("Invalid date or time zone");
  const duration = start.plus({ days: 1 }).diff(start, "minutes").minutes;
  return { start, duration, stamp: start.toMillis() };
}
export function position(s, d, minute) {
  return beam(s, getPosition(new Date(d.stamp + minute * 60000), s.lat, s.lon));
}
// x is right when facing the window, z is distance into the room.
// Project through the opening and clip against the two side walls.
export function beam(s, { altitude, azimuth }) {
  const rad = Math.PI / 180,
    delta = (azimuth - s.face) * rad;
  const front = Math.cos(delta);
  const zero = { altitude, azimuth, area: 0, polygon: [], low: s.sill };
  if (altitude <= 0 || front <= 1e-6) return zero;
  const rise = Math.tan(altitude * rad) / front,
    run = Math.tan(delta);
  const low = Math.max(s.sill, s.block - s.gap * rise);
  const near = low / rise,
    far = Math.min(s.depth, s.head / rise);
  if (near >= far) return { ...zero, low };
  const a = s.opening / 2,
    b = s.width / 2;
  let polygon = [
    [-a, near],
    [a, near],
    [a, far],
    [-a, far],
  ].map(([x, z]) => [x - z * run, z]);
  for (const sign of [-1, 1]) {
    const out = [];
    polygon.forEach(([x, z], i) => {
      const [u, v] = polygon[(i + 1) % polygon.length];
      if (x * sign <= b) out.push([x, z]);
      if (x * sign <= b !== u * sign <= b)
        out.push([b * sign, z + ((v - z) * (b * sign - x)) / (u - x)]);
    });
    polygon = out;
  }
  const area =
    Math.abs(
      polygon.reduce((sum, [x, z], i) => {
        const [u, v] = polygon[(i + 1) % polygon.length];
        return sum + x * v - u * z;
      }, 0),
    ) / 2;
  return { altitude, azimuth, polygon, area, near, far, low, run };
}
export function lit(s, b, x, z) {
  return (
    b.area > 0 &&
    z >= b.near &&
    z <= b.far &&
    Math.abs(x + z * b.run) <= s.opening / 2
  );
}
export function spans(samples, match) {
  const result = [];
  samples.forEach((b, i) => {
    if (!match(b)) return;
    const last = result.at(-1);
    if (last && last[1] === i * step) last[1] += step;
    else result.push([i * step, i * step + step]);
  });
  return result;
}
export function study(s) {
  const d = day(s);
  d.samples = Array.from({ length: d.duration / step }, (_, i) =>
    position(s, d, (i + 0.5) * step),
  );
  d.spans = spans(d.samples, (b) => b.area > 1e-6);
  d.total = d.spans.reduce((n, [a, b]) => n + b - a, 0);
  return d;
}
