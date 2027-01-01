import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { extname, resolve } from "node:path";
const base = fileURLToPath(new URL("../", import.meta.url));
const output = fileURLToPath(
  new URL("../../docs/screenshots/ob/", import.meta.url),
);
await mkdir(output, { recursive: true });
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".png": "image/png",
};
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    const file = resolve(
      base,
      "." + path + (path.endsWith("/") ? "index.html" : ""),
    );
    assert(file.startsWith(base));
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": types[extname(file)] }).end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.VERIFY_CHROME || "/usr/bin/chromium",
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("response", (r) => {
    if (!r.ok()) errors.push(r.url());
  });
  page.on("requestfailed", (r) => errors.push(r.url()));
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.locator('a[href="./onboarding/ob/"]').click();
  await page.waitForSelector(".ak-phone");
  const phone = page.locator(".ak-phone");
  const shot = async (label) => {
    await page.evaluate(() => document.fonts.ready);
    await phone.screenshot({ path: output + label + ".png" });
  };
  const step = () => new URL(page.url()).searchParams.get("step");
  const button = (act, v) =>
    page.locator(
      '[data-act="' +
        act +
        '"]' +
        (v === undefined ? "" : '[data-value="' + v + '"]'),
    );
  const click = (a, v) => button(a, v).first().click();
  const jump = (k) => click("jump", k);
  let checked = 0;
  async function layout() {
    const bad = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode()));
      return [
        ...document.querySelectorAll("html,main,.ak-phone,.ak-phone *,button"),
      ]
        .filter(
          (el) =>
            el.clientWidth &&
            (el.scrollWidth > el.clientWidth + 1 ||
              (el.tagName === "BUTTON" &&
                el.scrollHeight > el.clientHeight + 1)),
        )
        .map((e) => [
          e.className,
          e.textContent.slice(0, 40),
          e.clientWidth,
          e.scrollWidth,
        ]);
    });
    assert.deepEqual(bad, [], page.url() + JSON.stringify(bad));
    assert.deepEqual(errors, []);
    checked++;
  }
  for (const lang of ["en", "de"])
    for (const theme of ["dark", "light"])
      for (const size of ["100", "150"]) {
        // Programmatic clicks keep the matrix independent of the outer page scroll.
        for (const [a, v] of Object.entries({ lang, theme, size }))
          await button(a, v).evaluate((b) => b.click());
        for (let i = 0; i < 6; i++) {
          await button("option", i).evaluate((b) => b.click());
          for (const k of await button("jump").evaluateAll((bs) =>
            bs.map((b) => b.dataset.value),
          )) {
            await button("jump", k).evaluate((b) => b.click());
            assert.equal(step(), k);
            await layout();
            if (k === "pay") {
              for (const j of [1, 2, 0]) {
                await button("plan", j).evaluate((b) => b.click());
                await layout();
              }
            }
            if (
              lang === "en" &&
              theme === "dark" &&
              size === "100" &&
              [
                "today",
                "staples",
                "subtract",
                "handoff",
                "pack",
                "review",
              ].includes(k)
            ) {
              if (k === "subtract") await click("subtract", "oil");
              await shot("ob" + i + "-" + k);
            }
            if (
              i === 2 &&
              k === "pay" &&
              lang === "de" &&
              theme === "light" &&
              size === "150"
            )
              await shot("de-large");
          }
        }
        console.log(lang, theme, size, checked);
      }
  await click("lang", "en");
  await click("theme", "dark");
  await click("size", 100);
  const paths = [
    "toggle:milk next sign:invite next go:list",
    "next toggle:milk next next store:0 answer:0 next consent:no next go:list",
    "next meal:0 subtract:oil subtract:salt next next store:0 answer:0 consent:no next go:list",
    "next answer:0 toggle:milk next next consent:no next next go:list",
    "next stores:0 stores:1 next toggle:milk toggle:bread next next answer:0 answer:0 consent:no next go:list",
    "next parse next next answer:0 consent:no next go:list",
  ];
  for (const [i, path] of paths.entries()) {
    await click("option", i);
    const screens = new Set([step()]);
    const actions = path.split(" ");
    for (const action of actions) {
      if (step() === "labor") await button("next").waitFor();
      if (step() === "consent")
        assert.equal(await phone.locator("[aria-pressed=true]").count(), 0);
      await click(...action.split(":"));
      screens.add(step());
    }
    assert.equal(step(), "list");
    const cells = await page
      .locator("tbody tr")
      .nth(i)
      .locator("td")
      .allTextContents();
    assert.equal(+cells[1], screens.size);
    assert.equal(+cells[2], actions.length);
    console.log(i, screens.size, "screens", actions.length, "taps");
    if (i === 4 || i === 5) assert.match(await phone.innerText(), /Costco/);
    if (i === 5) assert.equal(await button("check").count(), 6);
    if (i === 2) {
      assert.doesNotMatch(await phone.innerText(), /Salt|Olive oil/);
      await shot("list");
    }
    if (!i) continue;
    assert.match(await phone.innerText(), /Sign in to back up/);
    await phone.locator("input").fill("Rice");
    await phone.locator("input").press("Enter");
    await phone.getByText("Rice").click();
    await click("edit");
    await phone.getByText("Rice").click();
    assert.equal(await phone.getByText("Rice").count(), 0);
    await click("edit");
    await click("go", "more");
    assert.match(await phone.innerText(), /Answers not saved/);
    await jump("consent");
    await click("consent", "yes");
    if (i === 3) await click("next");
    await click("next");
    assert.equal(step(), "pay");
    assert.equal(await button("plan", 0).getAttribute("aria-pressed"), "true");
    for (const plan of [2, 0, 1]) {
      await click("plan", plan);
      assert(
        (await button("buy").innerText()).includes(
          ["24.99", "3.99", "149.99"][plan],
        ),
      );
      await layout();
    }
    await click("buy");
    await click("go", "more");
    assert.match(await phone.innerText(), /Anonymous/);
    assert.match(await phone.innerText(), /Monthly/);
    assert.match(await phone.innerText(), /Answers saved/);
    await click("restore");
    await click("sign", "more");
    assert.match(await phone.innerText(), /Signed in/);
    await jump("join");
    await phone.locator("input").fill("246810");
    await phone.locator("input").press("Enter");
    assert.equal(step(), "list");
  }
  await click("option", 4);
  await jump("list");
  await click("go", "add1");
  await phone.locator("input").fill("Soap");
  await phone.locator("input").press("Enter");
  assert.match(await phone.innerText(), /Costco[\s\S]*Soap/);
  await click("option", 5);
  await jump("paste");
  await phone.locator("textarea").fill("- milk, Milk; Eggs\n• Bread");
  await click("parse");
  assert.equal(await button("remove").count(), 3);
  await click("option", 2);
  await jump("pay");
  await shot("paywall");
  await page.setViewportSize({ width: 1280, height: 1100 });
  await click("option", 2);
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: output + "round.png" });
  assert.deepEqual(errors, []);
  console.log("PASS", checked, "layouts, 0 console or asset errors");
} finally {
  await browser?.close();
  server.close();
}
