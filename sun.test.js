import test from "node:test";
import assert from "node:assert/strict";
import {
  defaults as base,
  beam,
  day,
  study,
  lit,
  position,
  spans,
} from "./sun.js";
import { calendar } from "./year.js";
const sample = { ...base, width: 5, depth: 4, opening: 2, sill: 1, head: 3 };
const direct = (s, azimuth = 180, altitude = 45) =>
  beam(s, { azimuth, altitude });
test("projected patch and individual points at 45 degrees", () => {
  const b = direct(sample);
  assert.ok(Math.abs(b.area - 4) < 1e-8);
  assert.ok(lit(sample, b, 0, 2));
  assert.ok(!lit(sample, b, 1.1, 2));
  assert.ok(!lit(sample, b, 0, 0.9));
  assert.equal(direct(sample, 0).area, 0);
  assert.equal(direct(sample, 180, -2).area, 0);
  assert.equal(direct(sample, 270).area, 0);
  assert.ok(Math.abs(direct({ ...sample, block: 4, gap: 2 }).area - 2) < 1e-8);
  assert.equal(direct({ ...sample, block: 6, gap: 2 }).area, 0);
});
test("polygon area matches independent floor sampling across angles, including clipping", () => {
  for (const azimuth of [112, 150, 180, 219, 255])
    for (const altitude of [15, 35, 65]) {
      const b = direct(sample, azimuth, altitude);
      const angle = ((azimuth - 180) * Math.PI) / 180;
      let count = 0;
      for (let i = 0; i < 500; i++)
        for (let j = 0; j < 400; j++) {
          const x = (i + 0.5) / 100 - 2.5,
            z = (j + 0.5) / 100;
          const dist = z / Math.cos(angle),
            height = dist * Math.tan((altitude * Math.PI) / 180);
          if (
            height >= 1 &&
            height <= 3 &&
            Math.abs(x + dist * Math.sin(angle)) < 1
          )
            count++;
        }
      assert.ok(Math.abs(count / 10000 - b.area) < 0.03);
    }
});
test("civil time, DST and disconnected exposure intervals", () => {
  assert.equal(day({ ...base, date: "2026-03-08" }).duration, 1380);
  assert.equal(day({ ...base, date: "2026-11-01" }).duration, 1500);
  assert.deepEqual(spans([false, true, true, false, true], Boolean), [
    [5, 15],
    [20, 25],
  ]);
  const polar = study({
    ...base,
    lat: 80,
    lon: 0,
    zone: "UTC",
    date: "2026-12-21",
  });
  assert.equal(polar.total, 0);
});
test("New York demo and annual losses", () => {
  const s = { ...base, date: "2026-12-21" };
  const d = study(s);
  assert.equal(d.total, 490);
  const noon = position(s, d, 720);
  assert.ok(
    noon.altitude > 25 &&
      noon.altitude < 27 &&
      Math.abs(noon.azimuth - 180) < 10,
  );
  const blocked = { ...s, block: 9 };
  assert.equal(study(blocked).total, 0);
  const clear = calendar(s),
    plan = calendar(blocked);
  assert.equal(clear.total - plan.total, plan.lost);
  assert.equal(calendar({ ...s, date: "2028-01-01" }).rows.length, 366);
});
