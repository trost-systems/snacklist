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
  async function verifyWinner(lang) {
    const press = async (a, v) =>
      button(a, v)
        .first()
        .evaluate((b) => b.click());
    const enter = async (value) => {
      await phone.locator("form input").fill(value);
      await phone.locator("form input").press("Enter");
    };
    const german = lang === "de";
    for (const dinner of [true, false]) {
      await press("option", 6);
      assert.equal(new URL(page.url()).searchParams.get("o"), "obw");
      if (dinner) {
        await press("meal", 0);
        await press("subtract", "oil");
        await press("subtract", "salt");
        assert.equal(await phone.locator("s").count(), 2);
      } else {
        await press("groceries");
        await press("toggle", "milk");
        await press("toggle", "paste");
        await enter("Kiwi");
      }
      await layout();
      await press("next");
      assert.deepEqual(
        await button("shop").allTextContents(),
        german
          ? ["Aldi", "REWE", "Edeka", "Lidl", "dm"]
          : ["Trader Joe's", "Costco", "Walmart", "Tesco", "Aldi"],
      );
      await press("shop", "Aldi");
      await enter("Market & Co");
      if (!dinner) await enter("Rossmann");
      await press("household", dinner ? 0 : 1);
      const sharing = phone.getByText(/live list|Live-Liste/);
      assert.equal(await sharing.count(), dinner ? 0 : 1);
      await layout();
      await press("next");
      assert.equal(step(), "labor");
      assert.match(
        await phone.innerText(),
        dinner
          ? /Removing 2 pantry items|2 Vorräte/
          : /Preparing 3 items|3 Artikel/,
      );
      await phone.getByText(/Aldi & Market & Co/).waitFor();
      await page.waitForURL(/step=preview/);
      const groups = phone.locator(".store-group");
      assert.deepEqual(
        await groups.locator("h4").allTextContents(),
        dinner ? ["Aldi", "Market & Co"] : ["Aldi", "Market & Co", "Rossmann"],
      );
      if (!dinner) {
        assert.match(await groups.first().innerText(), /Milk|Milch/);
        assert.match(await groups.last().innerText(), /Toothpaste|Zahnpasta/);
        await press("move", 0);
        assert.match(await groups.nth(1).innerText(), /Milk|Milch/);
      }
      assert.equal(await button("remove").count(), dinner ? 2 : 3);
      if (dinner)
        assert.deepEqual(
          await button("remove").allTextContents(),
          german ? ["Nudeln×", "Tomaten×"] : ["Pasta×", "Tomatoes×"],
        );
      await enter("Rice");
      assert.equal(await phone.locator("#remember").isChecked(), false);
      await layout();
      await press("next");
      assert.equal(step(), "pay");
      assert.equal(
        await button("plan", 0).getAttribute("aria-pressed"),
        "true",
      );
      assert.equal(await phone.locator(".recovery button").count(), 1);
      assert.equal(await phone.locator(".recovery li").count(), 2);
      assert.doesNotMatch(await phone.innerText(), /\bMCP\b/);
      if (!german) {
        assert.match(await phone.innerText(), /Shown in USD/);
        assert.match(await phone.innerText(), /\$49\.99 USD one-time/);
        assert.doesNotMatch(
          await phone.innerText(),
          /\$[0-9]+\.[0-9]{2}(?! USD)/,
        );
      }
      await layout();
      if (!dinner) {
        await press("go", "list");
        assert.match(await phone.innerText(), /Kiwi/);
        assert.match(await phone.innerText(), /live list|Live-Liste/);
        assert.match(await groups.nth(1).innerText(), /Milk|Milch/);
        await press("move", 0);
        assert.match(await groups.last().innerText(), /Milk|Milch/);
        await layout();
        await press("go", "more");
        assert.equal(await phone.locator(".upgrade button").count(), 1);
        assert.equal(await phone.locator(".recovery li").count(), 2);
        assert.match(
          await phone.innerText(),
          /Setup not saved|Auswahl nicht gespeichert/,
        );
        await layout();
        await press("go", "pay");
        await press("plan", 1);
      }
      await press("buy");
      assert.equal(step(), "success");
      await layout();
      await press("go", "list");
      assert.match(await phone.innerText(), /Rice/);
      await layout();
      await press("go", "more");
      assert.equal(await button("manage").count(), 1);
      assert.match(await phone.innerText(), /Renews on|Verlängert sich am/);
      assert.doesNotMatch(await phone.innerText(), /149|Lifetime|Upgrade/);
      await press("manage");
      await layout();
      await press("restore");
      assert.equal(await button("manage").count(), 1);
    }
    await press("option", 6);
    await press("meal", 1);
    assert.match(await phone.innerText(), /Avocado/);
    await layout();
    await press("back");
    await press("go", "join");
    await enter("246810");
    assert.equal(step(), "list");
    assert.match(await phone.innerText(), /Shared list|Gemeinsame Liste/);
    await layout();
  }
  for (const lang of ["en", "de"])
    for (const theme of ["dark", "light"])
      for (const size of ["100", "150"]) {
        // Programmatic clicks keep the matrix independent of the outer page scroll.
        for (const [a, v] of Object.entries({ lang, theme, size }))
          await button(a, v).evaluate((b) => b.click());
        for (let i = 0; i < 7; i++) {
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
        await verifyWinner(lang);
        console.log(lang, theme, size, checked);
      }
  await page.setViewportSize({ width: 358, height: 844 });
  for (const lang of ["en", "de"]) {
    await click("lang", lang);
    await jump("pay");
    for (const plan of [0, 1, 2]) {
      await click("plan", plan);
      await layout();
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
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
    "meal:0 subtract:oil subtract:salt next shop:Aldi household:0 next next go:list",
  ];
  for (const [i, path] of paths.entries()) {
    await click("option", i);
    const screens = new Set([step()]);
    const actions = path.split(" ");
    for (const action of actions) {
      if (step() === "labor" && i === 6) {
        await page.waitForURL(/step=preview/);
        screens.add(step());
      } else if (step() === "labor") await button("next").waitFor();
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
    if (i === 6) {
      await jump("preview");
      await phone.locator("#remember").check();
      await click("next");
      await click("plan", 2);
      assert.match(await button("buy").innerText(), /\$49\.99 USD/);
      await click("buy");
      await click("sign", "list");
      await click("go", "more");
      assert.match(await phone.innerText(), /Setup saved/);
      assert.equal(await button("manage").count(), 0);
      continue;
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
  await page.goto(
    "http://127.0.0.1:" + server.address().port + "/onboarding/ob/?o=obw",
  );
  await shot("obw-entry");
  await click("meal", 0);
  await click("subtract", "salt");
  await click("next");
  await click("household", 0);
  await click("next");
  await page.waitForURL(/step=preview/);
  await phone.locator("form input").fill("Rice");
  await phone.locator("form input").press("Enter");
  await click("back");
  assert.equal(step(), "setup");
  await click("shop", "Aldi");
  await click("next");
  await page.waitForURL(/step=preview/);
  assert.match(await phone.innerText(), /Rice/);
  await shot("obw-preview");
  await click("go", "list");
  await click("go", "more");
  assert.match(await phone.innerText(), /Setup not saved/);
  await click("go", "pay");
  await shot("obw-pay");
  await click("restore");
  assert.match(await phone.innerText(), /Premium active/);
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
  await click("option", 6);
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: output + "round.png" });
  assert.deepEqual(errors, []);
  console.log("PASS", checked, "layouts, 0 console or asset errors");
} finally {
  await browser?.close();
  server.close();
}
