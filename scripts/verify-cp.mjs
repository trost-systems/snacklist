import { createServer } from "node:http";
import { readFileSync, mkdirSync, statSync } from "node:fs";
import { resolve, extname } from "node:path";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(
  new URL("../prototypes/src-ha/package.json", import.meta.url),
)("playwright");
const root = new URL("../prototypes/", import.meta.url).pathname;
const out = process.env.VERIFY_OUT || "/tmp/verify-cp";
mkdirSync(out, { recursive: true });
const server = createServer((req, res) => {
  let path = new URL(req.url, "http://localhost").pathname;
  const file = resolve(
    root,
    "." + path + (path.endsWith("/") ? "index.html" : ""),
  );
  if (
    !file.startsWith(root) ||
    !statSync(file, { throwIfNoEntry: false })?.isFile()
  )
    return res.writeHead(404).end();
  res.setHeader(
    "content-type",
    {
      ".html": "text/html",
      ".js": "application/javascript",
      ".css": "text/css",
      ".woff2": "font/woff2",
      ".png": "image/png",
    }[extname(file)] || "application/octet-stream",
  );
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  executablePath: process.env.VERIFY_CHROME || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const phone = page.locator(".cp");
  const load = async (
    o,
    lang = "en",
    theme = "light",
    text = 100,
    sample = "many",
  ) => {
    await page.goto(
      url +
        "/display/cp/?" +
        new URLSearchParams({ o, lang, theme, text, sample }),
    );
    await phone.waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  const inspect = async () =>
    phone.evaluate((el) => {
      const box = el.getBoundingClientRect(),
        view = el.querySelector(".scroll").getBoundingClientRect();
      const bad = [];
      for (const n of [el, ...el.querySelectorAll("*")]) {
        const r = n.getBoundingClientRect();
        if (
          r.width &&
          (r.left < box.left - 1 ||
            r.right > box.right + 1 ||
            (!n.closest(".scroll") &&
              (r.top < box.top - 1 || r.bottom > box.bottom + 1)) ||
            (n.clientWidth && n.scrollWidth > n.clientWidth + 1) ||
            (n.clientHeight &&
              !n.matches(".scroll") &&
              n.scrollHeight > n.clientHeight + 1))
        )
          bad.push([n.className || n.tagName, n.innerText?.slice(0, 20)]);
      }
      const rows = [...el.querySelectorAll(".cp-row")].filter((n) => {
        const r = n.getBoundingClientRect();
        return r.top >= view.top && r.bottom <= view.bottom;
      }).length;
      return { bad, rows, size: [box.width, box.height] };
    });
  const snap = (name) => phone.screenshot({ path: out + "/" + name + ".png" });
  const click = (selector) => page.locator(selector).click();
  const open = (id) => click('[data-open="' + id + '"]');
  const fold = (i) => click('[data-fold="' + i + '"]');
  const paths = {
    today: [],
    cp1: ["more", "settings"],
    cp2: ["menu"],
    cp3: ["inline"],
    cp4: ["fold"],
    cp5: ["options0"],
  };
  const reach = async (o) => {
    for (const id of paths[o]) await (id === "fold" ? fold(0) : open(id));
  };
  const data = JSON.parse(readFileSync(root + "src-ha/findings.json"));
  const check = async (label) => {
    const m = await inspect();
    assert.deepEqual(m.size, [390, 844]);
    assert.deepEqual(m.bad, [], label);
    return m.rows;
  };
  const expanded = async () =>
    phone
      .locator("[data-fold]")
      .evaluateAll((nodes) =>
        nodes.map((n) => n.getAttribute("aria-expanded") === "true"),
      );
  const all = phone.locator('[data-switch="all"]');
  const reopen = () => click("[data-reopen]");
  const reset = () => click("[data-reset]");
  const settings = async () => {
    await open("more");
    await open("settings");
  };
  const states = (v, n = 7) => Array(n).fill(v);
  for (const [i, o] of Object.keys(paths).entries()) {
    const expected = data.rows[i];
    for (const lang of ["en", "de"])
      for (const theme of ["light", "dark"])
        for (const size of [100, 310]) {
          const label = [o, lang, theme, size].join("-");
          await load(o, lang, theme, size);
          await reset();
          assert.deepEqual(await expanded(), states(true));
          const rows = await check(label);
          if (size === 100) assert.equal(rows, expected[4], label);
          assert.equal(expected[5], 0);
          await snap(label);
          if (o === "today") {
            await fold(0);
            await reopen();
            assert.deepEqual(await expanded(), states(true));
            continue;
          }
          await phone.evaluate((el) => {
            window.taps = 0;
            el.addEventListener("click", () => window.taps++);
          });
          await reach(o);
          await check(label + " control");
          assert.equal(await all.getAttribute("aria-checked"), "false");
          assert.equal(await page.evaluate(() => window.taps), expected[1]);
          if (size === 100) {
            assert.ok(
              await all.evaluate((el) => {
                const r = el.getBoundingClientRect(),
                  v = el.closest(".scroll").getBoundingClientRect();
                return r.top >= v.top && r.bottom <= v.bottom;
              }),
              label,
            );
          }
          await all.click();
          assert.equal(await page.evaluate(() => window.taps), expected[2]);
          assert.equal(await all.getAttribute("aria-checked"), "true");
          await check(label + " enabled");
          await snap(label + "-enabled");
          await reopen();
          assert.deepEqual(await expanded(), states(false), label);
          await check(label + " reopened");
          await fold(0);
          assert.deepEqual(await expanded(), [true, ...states(false, 6)]);
          await fold(0);
          assert.deepEqual(await expanded(), states(false));
          if (o === "cp4") {
            assert.equal(await all.count(), 0);
            await settings();
          } else await reach(o);
          await all.click();
          await reopen();
          assert.deepEqual(await expanded(), states(true));
        }
    console.log(expected.join(" | "));
    for (const sample of ["none", "one", "long"])
      for (const lang of ["de", "en"]) {
        await load(o, lang, "dark", 310, sample);
        await reset();
        const count = { none: 0, one: 1, long: 7 }[sample];
        assert.deepEqual(await expanded(), states(true, count));
        await check(o + sample);
        if (o === "today") continue;
        if (!count && ["cp4", "cp5"].includes(o)) await settings();
        else await reach(o);
        await check(o + sample + " switch");
        await all.click();
        await reopen();
        assert.deepEqual(await expanded(), states(false, count));
        await check(o + sample + " reopened");
      }
  }
  await load("cp5");
  await reset();
  const one = phone.locator('[data-switch="one"]');
  await reach("cp5");
  await one.click();
  await reopen();
  assert.deepEqual(await expanded(), [false, ...states(true, 6)]);
  await reach("cp5");
  await all.click();
  await one.click();
  await reopen();
  assert.deepEqual(await expanded(), [true, ...states(false, 6)]);
  await snap("cp5-exception");
  await reach("cp5");
  await click(".cp-done");
  await page.reload();
  await phone.waitFor();
  assert.deepEqual(await expanded(), states(false));
  await load("cp4");
  await reset();
  await fold(0);
  await click(".cp-done");
  await reopen();
  await fold(0);
  assert.equal(await all.count(), 0);
  await open("more");
  await click("nav button:first-child");
  assert.deepEqual(await expanded(), [false, ...states(true, 6)]);
  await page.goto(url);
  const links = await page
    .locator(".overview-list a")
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href")));
  assert.deepEqual(links.slice(0, 8), [
    "/display/cp/",
    "/heard/ha/",
    "/access/ak/",
    "/add/dm/",
    "/add/ae/",
    "/focus/fh/",
    "/reminders/sr/",
    "/onboarding/t/",
  ]);
  for (const path of links.slice(0, 8)) {
    await page.goto(url + path);
    await page.locator('a[href="/"]').first().waitFor();
    if (path != "/display/cp/") assert.equal(await phone.count(), 0);
  }
  for (const [old, target] of [
    ["round", "onboarding/t"],
    ["ha", "heard/ha"],
    ["cp", "display/cp"],
  ]) {
    await page.goto(url + "/" + old + "/?lang=de#test");
    await page.waitForURL(url + "/" + target + "/?lang=de#test");
  }
  assert.deepEqual(errors, []);
  console.log("Passed. Screenshots in " + out);
} finally {
  await browser.close();
  server.close();
}
