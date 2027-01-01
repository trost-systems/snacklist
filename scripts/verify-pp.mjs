import { createServer } from "node:http";
import { readFileSync, mkdirSync, statSync } from "node:fs";
import { resolve, extname } from "node:path";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(
  new URL("../prototypes/src-ha/package.json", import.meta.url),
)("playwright");
const root = new URL("../prototypes/", import.meta.url).pathname;
const out = process.env.VERIFY_OUT || "/tmp/verify-pp";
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
      ".json": "application/json",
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
import { writeFileSync } from "node:fs";
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 1200 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto(url);
  await page.locator(".overview-card").first().waitFor();
  assert.equal(
    await page.locator(".overview-card").first().getAttribute("href"),
    "/premium/pp/",
  );
  await page.locator('a[href="/heard/ha/"]').waitFor();
  await page.locator(".overview-card").first().click();
  const phone = page.locator(".phone");
  await page.locator("#controls [data-set]").first().waitFor();

  const tap = (t) =>
    phone
      .locator('[data-go="' + t + '"]')
      .first()
      .click();
  const rows = [];
  for (let n = 0; n < 6; n++) {
    const row = { heights: [], only: true, clips: 0 };
    for (let s = 0; s < 5; s++) {
      row.heights.push([]);
      for (let d = 0; d < 2; d++)
        for (let l = 0; l < 2; l++) {
          await page.evaluate(
            (values) =>
              values.forEach((value, i) =>
                document
                  .querySelector(
                    `#controls [data-set="${i}"][data-index="${value}"]`,
                  )
                  .click(),
              ),
            [n, s, d, l],
          );
          const id = [n, s, d, l].join("-");
          const data = await phone.evaluate(async (p) => {
            await document.fonts.ready;
            await Promise.all(
              [...p.querySelectorAll("img")].map((i) => i.decode()),
            );
            const a = p.querySelector("article"),
              sc = p.querySelector(".scroll");
            const bottom = sc.getBoundingClientRect().bottom;
            function visible(word) {
              const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
              while (walker.nextNode()) {
                const t = walker.currentNode,
                  k = t.data.indexOf(word);
                if (k < 0) continue;
                const r = document.createRange();
                r.setStart(t, k);
                r.setEnd(t, k + word.length);
                if (r.getBoundingClientRect().bottom <= bottom) return true;
              }
              return false;
            }
            const clips = [p, ...p.querySelectorAll("*")]
              .filter(
                (el) =>
                  (el.scrollWidth > el.clientWidth + 1 && el.clientWidth) ||
                  (el !== sc &&
                    getComputedStyle(el).overflowY !== "visible" &&
                    el.scrollHeight > el.clientHeight + 1 &&
                    el.clientHeight),
              )
              .map((el) => el.outerHTML.slice(0, 60));
            return {
              width: p.offsetWidth,
              height: p.offsetHeight,
              h: a.offsetHeight,
              clips,
              text: a.innerText,
              date: visible("8 Jan 2028"),
              price: visible("€24.99"),
            };
          });
          assert.deepEqual([data.width, data.height], [390, 844]);
          assert.deepEqual(data.clips, [], id);
          if (!d) row.heights[s].push(data.h);
          else assert.equal(data.h, row.heights[s][l]);
          if (s !== 2 && data.text.includes("Lifetime")) row.only = false;
          if (s === 2) {
            assert.match(data.text, /Ends on 8 Jan 2028/);
            assert.doesNotMatch(data.text, /renews/i);
            assert.match(data.text, /Lifetime/);
            assert.match(data.text, /149.99/);
          }
          if (n && s === 0)
            for (const term of [
              "Apple",
              "Cancel",
              "24.99",
              "8 Jan 2028",
              "Yearly",
            ])
              assert.ok(data.text.includes(term), id + term);
          if (n && s === 1) assert.match(data.text, /Renews on 8 Jan 2028/);
          if (n && s === 3) assert.match(data.text, /Expired|Ended on/);
          await phone.screenshot({ path: out + "/" + id + ".png" });
          if (s === 1 && !d && !l) {
            row.visible = [data.date, data.price]
              .map((x) => (x ? "Y" : "N"))
              .join(" / ");
            if (n) assert.equal(row.visible, "Y / Y");
            row.taps = 0;
            await phone.locator(".manage").click();
            row.taps++;
            if (n) {
              await phone.getByText("Customer Center · Preview").waitFor();
              await tap("apple");
            }
            await phone.getByText("Apple Subscriptions · Handoff").waitFor();
            await tap("back");
            assert.match(await phone.innerText(), /renews on/i);
            await phone.locator(".manage").click();
            if (n) await tap("apple");
            await tap("cancelled");
            assert.match(await phone.innerText(), /Ends on/);
          }
          if (n && s >= 3 && !d && !l) {
            if (s === 4) await phone.locator(".promo").click();
            if (s === 3 || n === 3) await tap("buy");
            await tap("checkout");
            await tap("success");
            assert.match(await phone.innerText(), /Renews on/);
          }
        }
    }
    assert.equal(row.only, n !== 0);
    rows.push(row);
    console.log(n, JSON.stringify(row));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + "/premium/pp/?o=pp1&s=2&theme=dark&text=310");
  await phone.getByText("Cancelled", { exact: true }).waitFor();
  assert.equal(await phone.evaluate((el) => el.offsetWidth), 390);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  assert.deepEqual(errors, []);
  const file = resolve(root, "src-pp/metrics.json");
  if (process.argv.includes("--update"))
    writeFileSync(file, JSON.stringify(rows, null, 2) + "\n");
  else assert.deepEqual(rows, JSON.parse(readFileSync(file)));
  console.log("PASS · 120 phone screenshots in " + out);
} finally {
  await browser.close();
  server.close();
}
