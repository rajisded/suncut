import { study, step, beam } from "./sun.js";
import { DateTime } from "luxon";
// Store elapsed minutes separately so the chart can use local wall time on DST days.
export function calendar(s) {
  const start = DateTime.fromISO(s.date.slice(0, 4) + "-01-01", {
    zone: s.zone,
  });
  const rows = [],
    clear = { ...s, block: 0 },
    area = s.width * s.depth;
  let total = 0,
    lost = 0;
  for (let i = 0; i < start.daysInYear; i++) {
    const date = start.plus({ days: i });
    const row = {
      date: date.toISODate(),
      month: date.month,
      elapsed: new Int16Array(288).fill(-1),
      strength: new Float32Array(288),
    };
    rows.push(row);
    const day = study({ ...s, date: row.date });
    total += day.total;
    for (const [j, b] of day.samples.entries()) {
      const m = j * step;
      const slot =
        day.duration === 1440
          ? j
          : Math.round((m + (sOffset(day, m) - day.start.offset)) / step);
      row.elapsed[slot] = m;
      if (b.area > 1e-6) row.strength[slot] = b.area / area;
      else if (s.block > 0 && b.altitude > 0 && beam(clear, b).area > 1e-6) {
        lost += step;
        row.strength[slot] = -2;
      } else if (b.altitude > 0) row.strength[slot] = -1;
    }
  }
  return { rows, total, lost };
}
function sOffset(day, m) {
  return day.start.plus({ minutes: m }).offset;
}
export function paintYear(annual) {
  const c = document.createElement("canvas");
  c.width = 288;
  c.height = annual.rows.length;
  const g = c.getContext("2d"),
    img = g.createImageData(c.width, c.height);
  const colors = [
    [104, 47, 32],
    [225, 65, 13],
    [255, 127, 28],
    [255, 207, 63],
    [255, 250, 182],
  ];
  annual.rows.forEach((row, y) =>
    row.strength.forEach((v, x) => {
      const k = (y * 288 + x) * 4;
      if (v <= 0)
        img.data.set(
          v === -2 ? [108, 111, 146] : v === -1 ? [58, 57, 57] : [33, 33, 35],
          k,
        );
      else {
        const u = 4 * Math.min(1, Math.sqrt(v * 1.7)),
          i = Math.min(3, Math.floor(u));
        for (let j = 0; j < 3; j++)
          img.data[k + j] =
            colors[i][j] + (colors[i + 1][j] - colors[i][j]) * (u - i);
      }
      img.data[k + 3] = 255;
    }),
  );
  g.putImageData(img, 0, 0);
  return c;
}
export function drawYear({ g, w, h }, annual, d, minute) {
  const small = w < 610;
  const x = small ? 40 : 84,
    y = small ? 100 : 106,
    W = w - x - (small ? 15 : 62),
    H = h - y - 72;
  g.fillStyle = "#292724";
  g.font = "750 " + (small ? 14 : 18) + "px Manrope,Arial";
  g.fillText(
    d.start.year +
      "   /   " +
      Math.round(annual.total / 60).toLocaleString("en-US") +
      " h of direct sun",
    x,
    y - 26,
  );
  if (annual.lost) {
    g.fillStyle = "#555987";
    g.font = "12px Plex,monospace";
    g.textAlign = "right";
    g.fillText(
      "−" + Math.round(annual.lost / 60) + " h blocked",
      x + W,
      small ? y - 8 : y - 26,
    );
  }
  g.drawImage(annual.image, x, y, W, H);
  g.textAlign = "right";
  g.fillStyle = "#504e4c";
  g.font = "11px Plex,monospace";
  let month = 0;
  const date = d.start.toISODate();
  let line = 0;
  annual.rows.forEach((row, i) => {
    if (row.date === date) line = i;
    if (month === row.month) return;
    month = row.month;
    const py = y + (i * H) / annual.rows.length;
    g.fillStyle = "#ffffff22";
    g.fillRect(x, py, W, 1);
    g.fillStyle = "#504e4c";
    g.fillText(
      "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[month - 1],
      x - 7,
      py + H / 24 + 4,
    );
  });
  for (let i = 0; i <= 24; i += small ? 6 : 3) {
    const px = x + (i / 24) * W;
    g.fillStyle = "#ffffff20";
    g.fillRect(px, y, 1, H);
    g.fillStyle = "#504e4c";
    g.textAlign = i === 24 ? "right" : i === 0 ? "left" : "center";
    g.fillText(String(i).padStart(2, "0") + ":00", px, y + H + 18);
  }
  const time = d.start.plus({ minutes: minute }),
    mx = x + ((time.hour * 60 + time.minute) / 1440) * W,
    my = y + ((line + 0.5) / annual.rows.length) * H;
  g.fillStyle = "#ffffff99";
  g.fillRect(mx, y, 1, H);
  g.fillRect(x, my, W, 1);
  g.beginPath();
  g.arc(mx, my, 5, 0, Math.PI * 2);
  g.fillStyle = "#221e19";
  g.fill();
  g.strokeStyle = "white";
  g.lineWidth = 2;
  g.stroke();
  return { x, y, W, H };
}
