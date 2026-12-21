import { calendar, paintYear, drawYear } from "./year.js";
let annual,
  annualKey,
  previousHeight = 0;
import { cities, defaults, study, position, lit, spans, step } from "./sun.js";
import { room } from "./room.js";
import { DateTime } from "luxon";
const $ = (id) => document.getElementById(id);
const icons = {
  year: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5",
  camera: "M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  share: "M9 11 4 11 4 21 20 21 20 11 15 11M12 15V2m-5 5 5-5 5 5",
  pin: "M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  cube: "M12 2 22 7v10l-10 5-10-5V7zM2 7l10 5 10-5M12 12v10",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  reset: "M3 4v6h6M3 10a9 9 0 1 1 1 7",
  play: "M7 4 20 12 7 20Z",
  pause: "M8 5v14M16 5v14",
};
function icon(key) {
  return `<svg width="17" height="17" viewBox="0 0 24 24" fill="${key === "play" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="${key === "pause" ? 4 : 1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;
}
document
  .querySelectorAll("[data-icon]")
  .forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
const ranges = {
  width: ["Room width", 3, 8, 0.1],
  depth: ["Room depth", 3, 8, 0.1],
  opening: ["Window width", 0.5, 7.6, 0.1],
  sill: ["Sill height", 0.1, 2, 0.1],
  head: ["Window top", 0.6, 2.9, 0.1],
  block: ["Roof height", 0, 60, 0.5],
  gap: ["Distance", 1, 60, 0.5],
};
for (const [key, [label, min, max, step]] of Object.entries(ranges)) {
  const element = document.createElement("label");
  element.className = "range";
  element.innerHTML = `<span class="row">${label}<output id="${key}Value"></output></span><input type="range" id="${key}" min="${min}" max="${max}" step="${step}">`;
  $(key === "block" || key === "gap" ? "buildingFields" : "roomFields").append(
    element,
  );
}
for (const city of [...Object.keys(cities).sort(), "Custom coordinates"])
  $("city").add(new Option(city, city));
const zones = [
  ...new Set([
    "UTC",
    ...Intl.supportedValuesOf("timeZone"),
    ...Object.values(cities).map((v) => v[2]),
  ]),
].sort();
for (const zone of zones) $("zone").add(new Option(zone, zone));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let s = { ...defaults },
  d,
  b,
  view,
  mode = false,
  point = null,
  selection,
  cache,
  playing = false,
  frame;
let scene;
try {
  scene = room($("scene"));
} catch {
  $("model").disabled = true;
  $("model").title = "3D requires WebGL 2";
  mode = true;
}
function restore() {
  const params = new URLSearchParams(location.hash.slice(1));
  for (const [key, value] of Object.entries(s)) {
    if (!params.has(key)) continue;
    const raw = params.get(key);
    if (typeof value === "number") {
      if (!Number.isFinite(+raw)) continue;
      const el = $(key);
      s[key] =
        key === "minute" ? Math.round(+raw) : clamp(+raw, +el.min, +el.max);
    } else if (
      (key === "city" &&
        (Object.hasOwn(cities, raw) || raw === "Custom coordinates")) ||
      (key === "zone" && zones.includes(raw)) ||
      (key === "date" &&
        /^\d{4}-\d{2}-\d{2}$/.test(raw) &&
        raw >= "1900-01-01" &&
        raw <= "2100-12-31" &&
        DateTime.fromISO(raw).isValid)
    )
      s[key] = raw;
  }
  if (params.has("compare") && Number.isFinite(+params.get("compare")))
    previousHeight = clamp(+params.get("compare"), 0, 60);
  if (params.get("map") === "1") mode = true;
  if (params.get("year") === "1") mode = "year";
  if (
    mode === true &&
    params.has("x") &&
    params.has("z") &&
    Number.isFinite(+params.get("x") + +params.get("z"))
  )
    point = ["x", "z"].map((k) => clamp(+params.get(k), 0, 1));
}
restore();
window.addEventListener("hashchange", () => {
  stop();
  s = { ...defaults };
  previousHeight = 0;
  mode = !scene;
  point = null;
  restore();
  $("opposite").open = s.block > 0;
  configure();
});
const stamp = (m) => d.start.plus({ minutes: m });
const clock = (m) => stamp(m).toFormat("HH:mm");
const duration = (m) =>
  Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m";
const round = (v) => Math.round(v * 10) / 10;
const pct = () => (b.area / (s.width * s.depth)) * 100;
const heading = () =>
  [
    "North",
    "Northeast",
    "East",
    "Southeast",
    "South",
    "Southwest",
    "West",
    "Northwest",
  ][Math.round(s.face / 45) % 8];
function configure(keepWallTime = false) {
  const old = keepWallTime && d ? stamp(s.minute) : null;
  if (Object.hasOwn(cities, s.city)) [s.lat, s.lon, s.zone] = cities[s.city];
  $("custom").hidden = s.city !== "Custom coordinates";
  s.opening = Math.min(s.opening, round(s.width - 0.4));
  s.head = Math.max(s.head, round(s.sill + 0.5));
  $("opening").max = round(s.width - 0.4);
  $("head").min = round(s.sill + 0.5);
  for (const k of Object.keys(s)) {
    if (k === "minute") continue;
    const input = $(k);
    if (document.activeElement !== input || input.type === "range")
      input.value = s[k];
    if (input.type === "range") {
      input.style.setProperty(
        "--pct",
        (100 * (s[k] - input.min)) / (input.max - input.min) + "%",
      );
      if (k !== "face") $(k + "Value").textContent = s[k].toFixed(1) + " m";
    }
  }
  $("direction").textContent = heading();
  $("degree").textContent = s.face + "°";
  $("needle").style.transform = "rotate(" + s.face + "deg)";
  document
    .querySelectorAll("[data-month]")
    .forEach((btn) =>
      btn.setAttribute("aria-pressed", s.date.endsWith(btn.dataset.month)),
    );
  try {
    d = study(s);
  } catch {
    s.date = defaults.date;
    $("date").value = s.date;
    d = study(s);
  }
  if (old)
    s.minute = Math.round(
      d.start
        .set({ hour: old.hour, minute: old.minute })
        .diff(d.start, "minutes").minutes,
    );
  s.minute = clamp(s.minute, 0, d.duration - 1);
  $("minute").max = d.duration - 1;
  if (s.block > 0) previousHeight = s.block;
  $("toggle").hidden = !previousHeight;
  if (previousHeight) {
    const loss = s.block
      ? study({ ...s, block: 0 }).total - d.total
      : d.total - study({ ...s, block: previousHeight }).total;
    $("toggle").textContent = s.block
      ? "Remove building · +" + duration(loss)
      : "Restore building · −" + duration(loss);
  }
  cache = null;
  selectPoint();
  render();
}
function selectPoint() {
  selection =
    point && mode === true
      ? spans(d.samples, (v) =>
          lit(s, v, (point[0] - 0.5) * s.width, point[1] * s.depth),
        )
      : d.spans;
  const n = selection.reduce((sum, [start, end]) => sum + end - start, 0);
  $("what").textContent =
    mode === true && point ? "At this point" : "Direct sun";
  $("total").textContent = duration(n);
  $("interval").textContent = n
    ? "Direct sun  " +
      selection.map(([a, b]) => clock(a) + "–" + clock(b)).join(" · ")
    : "No direct sun on " +
      (point && mode === true ? "this spot" : "the floor");
}
function render() {
  b = position(s, d, s.minute);
  $("scene").hidden = mode;
  $("plan").hidden = !mode;
  $("tools").hidden = mode;
  $("model").setAttribute("aria-pressed", !mode);
  $("map").setAttribute("aria-pressed", mode === true);
  $("year").setAttribute("aria-pressed", mode === "year");
  $("minute").value = s.minute;
  $("time").textContent = clock(s.minute);
  $("minute").setAttribute("aria-valuetext", clock(s.minute));
  $("tz").textContent = stamp(s.minute).toFormat("ZZZZ");
  $("area").textContent =
    pct() > 0 && pct() < 0.05 ? "<0.1%" : round(pct()) + "%";
  $("azimuth").textContent = round(b.azimuth) + "°";
  $("elevation").textContent = round(b.altitude) + "°";
  $("badge").textContent =
    b.altitude <= 0
      ? "Night"
      : b.area > 0
        ? "Direct sun"
        : b.low >= s.head
          ? "Blocked"
          : "Floor shaded";
  $("badge").style.setProperty("--dot", b.area > 0 ? "#ee5a23" : "#797e86");
  $("hint").textContent =
    mode === "year"
      ? stamp(s.minute).toFormat("dd LLL") +
        " · Tap to set date & time · Brighter = more floor lit"
      : mode
        ? point
          ? round(point[0] * s.width) +
            " m from left · " +
            round(point[1] * s.depth) +
            " m from window · tap to move"
          : "Tap the floor for hours at that spot"
        : "Drag to orbit";
  if (mode) drawMap();
  else scene.update(s, b);
  chart();
}
function surface(el) {
  const { clientWidth: w, clientHeight: h } = el;
  if (!w || !h) return;
  const r = Math.min(devicePixelRatio, 2);
  if (el.width !== Math.round(w * r) || el.height !== Math.round(h * r)) {
    el.width = Math.round(w * r);
    el.height = Math.round(h * r);
  }
  const g = el.getContext("2d");
  g.setTransform(r, 0, 0, r, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}
const palette = [
  "#ebe9e1",
  "#ffe59b",
  "#ffad4e",
  "#f16a2b",
  "#c12f19",
  "#761934",
];
function heat() {
  const c = document.createElement("canvas");
  c.width = Math.ceil(s.width * 28);
  c.height = Math.ceil(s.depth * 28);
  const g = c.getContext("2d"),
    img = g.createImageData(c.width, c.height);
  const table = palette.map((color) =>
    [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)),
  );
  const rays = d.samples.filter((b) => b.area > 0);
  let max = 0;
  const minutes = new Uint16Array(c.width * c.height);
  for (let j = 0; j < c.height; j++)
    for (let i = 0; i < c.width; i++) {
      const x = ((i + 0.5) / c.width - 0.5) * s.width,
        z = ((j + 0.5) * s.depth) / c.height;
      let t = 0;
      for (const v of rays) if (lit(s, v, x, z)) t += step;
      minutes[j * c.width + i] = t;
      max = Math.max(max, t);
    }
  max = Math.max(60, Math.ceil(max / 60) * 60);
  minutes.forEach((t, i) => {
    const a = (t / max) * 5,
      k = Math.min(4, Math.floor(a));
    for (let j = 0; j < 3; j++)
      img.data[4 * i + j] =
        table[k][j] + (a - k) * (table[k + 1][j] - table[k][j]);
    img.data[4 * i + 3] = 255;
  });
  g.putImageData(img, 0, 0);
  return { c, max };
}
function drawMap() {
  const target = surface($("plan"));
  if (!target) return;
  const { g, w, h } = target;
  if (mode === "year") {
    const key = JSON.stringify({ ...s, minute: 0, date: s.date.slice(0, 4) });
    if (annualKey !== key) {
      annual = calendar(s);
      annual.image = paintYear(annual);
      annualKey = key;
    }
    view = drawYear(target, annual, d, s.minute);
    return;
  }
  if (!cache) cache = heat();
  const scale = Math.min((w - 64) / s.width, (h - 177) / s.depth);
  const W = s.width * scale,
    H = s.depth * scale,
    x = (w - W) / 2,
    y = (h - H) / 2 + 6;
  view = { x, y, W, H };
  g.fillStyle = "#403d38";
  g.font = "11px Plex, monospace";
  g.textAlign = "center";
  g.fillText("WINDOW  /  " + s.face + "°", w / 2, y - 10);
  g.drawImage(cache.c, x, y, W, H);
  g.strokeStyle = "#403d38";
  g.lineWidth = 4;
  g.strokeRect(x, y, W, H);
  g.fillStyle = "#fff";
  g.fillRect(w / 2 - (s.opening * scale) / 2, y - 2, s.opening * scale, 4);
  g.lineWidth = 1.3;
  g.strokeStyle = "#262520aa";
  g.setLineDash([5, 4]);
  g.beginPath();
  for (const [a, z] of b.polygon) g.lineTo(w / 2 + a * scale, y + z * scale);
  g.closePath();
  g.stroke();
  g.setLineDash([]);
  if (point) {
    g.beginPath();
    g.arc(x + W * point[0], y + H * point[1], 6, 0, Math.PI * 2);
    g.fillStyle = "#191816";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = "white";
    g.stroke();
  }
  const grad = g.createLinearGradient(w / 2 - 70, 0, w / 2 + 70, 0);
  palette.forEach((v, i) => grad.addColorStop(i / 5, v));
  g.fillStyle = grad;
  g.fillRect(w / 2 - 70, y + H + 18, 140, 9);
  g.fillStyle = "#333";
  g.fillText("0h", w / 2 - 85, y + H + 27);
  g.fillText(cache.max / 60 + "h", w / 2 + 87, y + H + 27);
}
function chart() {
  const target = surface($("chart"));
  if (!target) return;
  const { g, w, h } = target,
    base = h - 23,
    X = (m) => 7 + ((w - 14) * m) / d.duration;
  const top = Math.max(1, ...d.samples.map((v) => v.area));
  const Y = (v) => base - ((base - 12) * v.area) / top;
  g.fillStyle = "#ece9df";
  for (const [start, end] of spans(d.samples, (v) => v.altitude > 0))
    g.fillRect(X(start), 8, X(end) - X(start), base - 8);
  g.fillStyle = "#7b776d";
  g.font = "11px Plex, monospace";
  g.textAlign = "center";
  for (let m = 0; m < d.duration - 30; m += 60) {
    const x = X(m);
    g.fillRect(x, base - 3, 1, 4);
    if (stamp(m).hour % (w < 550 ? 6 : 3) === 0) {
      g.textAlign = m === 0 ? "left" : "center";
      g.fillText(clock(m), x, h - 5);
    }
  }
  g.beginPath();
  g.moveTo(X(0), base);
  d.samples.forEach((v, i) => g.lineTo(X((i + 0.5) * step), Y(v)));
  g.lineTo(X(d.duration), base);
  g.strokeStyle = "#f47430";
  g.lineWidth = 1.6;
  g.stroke();
  const grad = g.createLinearGradient(0, 8, 0, base);
  grad.addColorStop(0, "#ff914ace");
  grad.addColorStop(1, "#ffcd7e88");
  g.fillStyle = grad;
  g.fill();
  if (mode === true && point) {
    g.fillStyle = "#302c24";
    for (const [a, b] of selection) g.fillRect(X(a), base - 4, X(b) - X(a), 4);
  }
  const x = X(s.minute);
  g.fillStyle = "#2b2925";
  g.fillRect(x - 1, 4, 2, base);
  g.beginPath();
  g.arc(x, Math.max(7, Y(b)), 6, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "white";
  g.lineWidth = 2;
  g.stroke();
}
for (const key of Object.keys(s)) {
  const el = $(key);
  el[el.type === "range" ? "oninput" : "onchange"] = () => {
    stop();
    if (!el.value || !el.validity.valid) {
      el.value = s[key];
      return;
    }
    s[key] = typeof defaults[key] === "number" ? Number(el.value) : el.value;
    if (key === "minute") render();
    else configure(["city", "zone", "date"].includes(key));
  };
}
$("dial").onpointerdown = (e) => {
  $("dial").setPointerCapture(e.pointerId);
  bearing(e);
};
$("dial").onpointermove = (e) => {
  if ($("dial").hasPointerCapture(e.pointerId)) bearing(e);
};
function bearing(e) {
  const r = $("dial").getBoundingClientRect();
  s.face =
    (Math.round(
      (Math.atan2(e.clientX - r.left - 41, 41 - e.clientY + r.top) * 180) /
        Math.PI,
    ) +
      360) %
    360;
  configure();
}
document.querySelectorAll("[data-month]").forEach(
  (btn) =>
    (btn.onclick = () => {
      s.date = s.date.slice(0, 5) + btn.dataset.month;
      configure(true);
    }),
);
$("plan").onclick = (e) => {
  const { x, y, W, H } = view;
  const u = (e.offsetX - x) / W,
    v = (e.offsetY - y) / H;
  if (mode === "year") {
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return;
    const row = annual.rows[Math.floor(v * annual.rows.length)];
    const minute = row.elapsed[Math.floor(u * 288)];
    if (minute === -1) return;
    stop();
    s.date = row.date;
    s.minute = minute;
    configure();
    return;
  }
  point = u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [u, v] : null;
  selectPoint();
  render();
};
$("plan").onkeydown = (e) => {
  if (!e.key.startsWith("Arrow")) return;
  e.preventDefault();
  if (mode === "year") {
    const date = stamp(s.minute).plus({
      minutes: { ArrowRight: 5, ArrowLeft: -5 }[e.key] || 0,
      days: { ArrowDown: 1, ArrowUp: -1 }[e.key] || 0,
    });
    if (date.year === d.start.year) {
      s.date = date.toISODate();
      s.minute = date.diff(date.startOf("day"), "minutes").minutes;
      configure();
    }
    return;
  }
  point ??= [0.5, 0.5];
  const k = ["ArrowLeft", "ArrowRight"].includes(e.key) ? 0 : 1;
  point[k] = clamp(
    point[k] + (["ArrowLeft", "ArrowUp"].includes(e.key) ? -0.025 : 0.025),
    0,
    1,
  );
  selectPoint();
  render();
};
$("year").onclick = () => {
  mode = "year";
  selectPoint();
  render();
};
$("map").onclick = () => {
  mode = true;
  selectPoint();
  render();
};
$("model").onclick = () => {
  mode = false;
  selectPoint();
  render();
};
$("toggle").onclick = () => {
  stop();
  s.block = s.block ? 0 : previousHeight;
  configure();
};
$("winter").onclick = () => {
  stop();
  s = { ...defaults, date: "2026-12-21", minute: 720, block: 9 };
  point = null;
  mode = !scene;
  scene?.reset();
  configure();
};
$("reset").onclick = () => {
  stop();
  previousHeight = 0;
  s = { ...defaults };
  point = null;
  mode = !scene;
  scene?.reset();
  $("opposite").open = false;
  history.replaceState(null, "", location.pathname);
  configure();
};
$("home").onclick = () => scene.reset();
$("plus").onclick = () => scene.zoom(0.15);
$("minus").onclick = () => scene.zoom(-0.15);
function stop() {
  playing = false;
  cancelAnimationFrame(frame);
  $("play").innerHTML = icon("play");
  $("play").setAttribute("aria-label", "Play day");
}
$("play").onclick = () => {
  if (playing) {
    stop();
    return;
  }
  playing = true;
  $("play").innerHTML = icon("pause");
  $("play").setAttribute("aria-label", "Pause");
  const start = performance.now(),
    offset = s.minute;
  function tick(t) {
    const m = (offset + Math.floor((t - start) * 0.065)) % d.duration;
    if (s.minute !== m) {
      s.minute = m;
      render();
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
};
function dialog() {
  stop();
  $("content").replaceChildren();
  $("dialog").showModal();
}
$("info").onclick = () => {
  dialog();
  $("content").append($("method").content.cloneNode(true));
};
$("close").onclick = () => $("dialog").close();
$("share").onclick = () => {
  dialog();
  const params = new URLSearchParams(s);
  if (!s.block && previousHeight) params.set("compare", previousHeight);
  if (mode) params.set(mode === "year" ? "year" : "map", "1");
  if (mode === true && point) {
    params.set("x", point[0]);
    params.set("z", point[1]);
  }
  const url = new URL(location.href);
  url.hash = params.toString();
  $("content").innerHTML =
    '<h2>Share this study</h2><p>The link includes the room settings, date, time and location, including custom coordinates.</p><input id="link" aria-label="Study link" readonly><button id="copy" class="dark">Copy link</button>';
  $("link").value = url.href;
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(url.href);
      $("copy").textContent = "Copied";
    } catch {
      $("link").select();
      $("copy").textContent = "Select and copy manually";
    }
  };
};
$("save").onclick = () => {
  stop();
  const c = document.createElement("canvas"),
    g = c.getContext("2d");
  c.width = 1600;
  c.height = 1100;
  g.fillStyle = "#f8f6f0";
  g.fillRect(0, 0, 1600, 1100);
  function text(t, x, y, size, color = "#252523") {
    g.fillStyle = color;
    g.font = "750 " + size + "px Manrope,Arial";
    g.fillText(t, x, y);
  }
  text("Suncut", 60, 80, 46, "#ec541d");
  const place =
    s.city === "Custom coordinates"
      ? s.lat.toFixed(3) + ", " + s.lon.toFixed(3)
      : s.city;
  text(
    place +
      "   /   " +
      s.date +
      "   /   " +
      clock(s.minute) +
      " " +
      stamp(s.minute).toFormat("ZZZZ") +
      "   /   " +
      s.face +
      "° " +
      heading(),
    280,
    78,
    30,
  );
  const img = mode ? $("plan") : $("scene"),
    scale = Math.min(1500 / img.width, 710 / img.height);
  g.drawImage(
    img,
    (1600 - img.width * scale) / 2,
    470 - (img.height * scale) / 2,
    img.width * scale,
    img.height * scale,
  );
  text(
    $("total").textContent +
      " direct sun " +
      (mode === true && point ? "at selected point" : "on floor") +
      "   ·   " +
      $("area").textContent +
      " lit at " +
      clock(s.minute),
    60,
    888,
    42,
  );
  text(
    "Room " +
      s.width +
      " × " +
      s.depth +
      " m    /    Window " +
      s.opening +
      " m wide, " +
      s.sill +
      "–" +
      s.head +
      " m above floor    /    " +
      (s.block ? "Roof +" + s.block + " m at " + s.gap + " m" : "Clear view"),
    60,
    958,
    27,
  );
  text(
    "Clear-sky estimate • Empty floor • " +
      (mode === "year"
        ? "Annual sunlit floor area"
        : mode
          ? "Daily exposure, dashed outline at selected time"
          : "Illustrative furniture") +
      " • rajisded.github.io/suncut",
    60,
    1030,
    23,
    "#6a6964",
  );
  const a = document.createElement("a");
  a.href = c.toDataURL();
  a.download = "suncut-" + s.date + ".png";
  a.click();
};
new ResizeObserver(() => {
  if (mode) drawMap();
  chart();
}).observe($("stage"));
$("opposite").open = s.block > 0;
configure();
document.fonts.ready.then(() => {
  chart();
  if (mode) drawMap();
});
