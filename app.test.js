import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
test("offline desktop, mobile, snapshots, map and link round trip", async (t) => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1360, height: 890 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.context().setOffline(true);
  page.setDefaultTimeout(5000);
  const open = async (p) =>
    p.goto(new URL("docs/index.html", import.meta.url).href);
  await open(page);
  assert.ok(await page.isVisible("#scene"));
  await page.click('[data-month="12-21"]');
  assert.equal(await page.textContent("#total"), "8h 10m");
  await page.click("#opposite summary");
  await page.fill("#block", "9");
  assert.equal(await page.textContent("#total"), "0h 00m");
  await page.click("#toggle");
  assert.equal(await page.textContent("#total"), "8h 10m");
  await page.click("#toggle");
  assert.equal(await page.textContent("#total"), "0h 00m");
  await page.click("#year");
  const bounds = await page.locator("#plan").boundingBox();
  await page
    .locator("#plan")
    .click({
      position: { x: bounds.width / 2, y: 106 + (bounds.height - 178) / 2 },
    });
  assert.match(await page.inputValue("#date"), /2026-07/);
  await page.click("#reset");
  await page.click("#map");
  await page.click("#plan");
  const total = await page.textContent("#total");
  assert.equal(await page.textContent("#what"), "At this point");
  await page.click("#share");
  const link = await page.inputValue("#link");
  const mobile = await browser.newPage({
    viewport: { width: 375, height: 812 },
  });
  await mobile.goto(link);
  assert.equal(await mobile.textContent("#total"), total);
  assert.equal(await mobile.textContent("#what"), "At this point");
  const width = async () =>
    assert.ok(
      await mobile.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  await width();
  await mobile.click("#year");
  await width();
  await mobile.click("#model");
  await mobile.selectOption("#city", "Mumbai");
  assert.equal(await mobile.inputValue("#zone"), "Asia/Kolkata");
  await mobile.selectOption("#city", "Custom coordinates");
  await mobile.fill("#lat", "-20");
  await mobile.locator("#lat").blur();
  await mobile.fill("#width", "3");
  assert.equal(await mobile.inputValue("#opening"), "2.6");
  await mobile.fill("#minute", "0");
  assert.equal(await mobile.textContent("#badge"), "Night");
  await mobile.click("#play");
  await mobile.waitForFunction(
    () => Number(document.querySelector("#minute").value) > 0,
  );
  await mobile.click("#play");
  const event = mobile.waitForEvent("download");
  await mobile.click("#save");
  const png = await readFile(await (await event).path());
  assert.equal(png.readUInt32BE(16), 1600);
  assert.equal(png.readUInt32BE(20), 1100);
  await width();
  assert.deepEqual(errors, []);
});
