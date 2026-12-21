import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const video = spawn(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-y",
    "-framerate",
    "20",
    "-f",
    "image2pipe",
    "-vcodec",
    "mjpeg",
    "-i",
    "-",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "16",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "suncut.mp4",
  ],
  { stdio: ["pipe", "inherit", "inherit"] },
);
try {
  const p = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  p.on("pageerror", console.log);
  await p.goto(
    new URL("docs/index.html#date=2026-12-21&minute=490", import.meta.url).href,
  );
  await p.evaluate(async () => {
    await document.fonts.ready;
    window.c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1080;
  });
  for (let i = 0; i < 320; i++) {
    const frame = await p.evaluate((i) => {
      const $ = (id) => document.getElementById(id);
      const edit = (key, value) => {
        if ($(key).value == String(value)) return;
        $(key).value = value;
        $(key).dispatchEvent(new Event("input"));
      };
      const m =
        i < 125
          ? 470 + Math.round((i * 490) / 124)
          : i < 150
            ? 960 - Math.round(((i - 125) * 240) / 25)
            : 720;
      edit("minute", m);
      const block =
        i < 160 ? 0 : Math.min(9, Math.round((((i - 160) * 9) / 72) * 2) / 2);
      edit("block", block);
      const g = c.getContext("2d");
      g.fillStyle = "#f2f0ea";
      g.fillRect(0, 0, 1080, 1080);
      function text(
        t,
        x,
        y,
        size,
        color = "#282620",
        font = "Manrope",
        weight = 760,
      ) {
        g.fillStyle = color;
        g.font = weight + " " + size + "px " + font;
        g.fillText(t, x, y);
      }
      const orange = "#ec511d";
      g.fillStyle = orange;
      g.beginPath();
      g.arc(71, 67, 22, 0, 7);
      g.fill();
      g.strokeStyle = "#f2f0ea";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(47, 75);
      g.lineTo(68, 75);
      g.lineTo(68, 63);
      g.lineTo(98, 63);
      g.stroke();
      text("Suncut", 107, 80, 39);
      text(
        "NEW YORK  /  DEC 21  /  SOUTH",
        625,
        77,
        24,
        "#635f54",
        "Plex",
        500,
      );
      text(
        i < 150
          ? "Will this apartment get winter sun?"
          : "Now add the building opposite.",
        48,
        164,
        52,
      );
      const scene = $("scene"),
        r = 625 / scene.height;
      g.drawImage(
        scene,
        540 - (scene.width * r) / 2,
        175,
        scene.width * r,
        625,
      );
      g.fillStyle = "#252522";
      g.fillRect(0, 788, 1080, 292);
      for (const [label, value, x] of [
        ["Local time", $("time").innerText, 50],
        [
          "Roof above floor",
          block ? block.toFixed(1) + " m" : "Clear view",
          315,
        ],
        ["Direct sun / day", $("total").innerText, 720],
      ]) {
        text(label, x, 855, 25, "#c9c7bf");
        text(value, x, 925, 51, x === 720 ? "#ff8659" : "#fffdf8");
      }
      g.fillStyle = "#56554d";
      g.fillRect(50, 964, 980, 1);
      text("Clear-sky model  ·  12 m gap", 50, 1028, 25, "#dbdad1");
      text("rajisded.github.io/suncut", 664, 1028, 24, "#f8f6ec", "Plex", 500);
      return c.toDataURL("image/jpeg", 0.97).split(",")[1];
    }, i);
    if (!video.stdin.write(Buffer.from(frame, "base64")))
      await once(video.stdin, "drain");
  }
} finally {
  video.stdin.end();
  await browser.close();
}
