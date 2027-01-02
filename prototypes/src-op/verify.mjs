import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { extname, resolve } from "node:path";
const base = fileURLToPath(new URL("../", import.meta.url));
const output = fileURLToPath(
  new URL("../../docs/screenshots/op/", import.meta.url),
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
    // The favicon is also a list image. Reuse it across rapid navigations
    // instead of starting another request just before leaving the page.
    if (extname(file) === ".png")
      res.setHeader("Cache-Control", "public, max-age=600");
    res.writeHead(200, { "Content-Type": types[extname(file)] }).end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
let browser;
import "./build.mjs";
import { writeFile } from "node:fs/promises";
const url = "http://127.0.0.1:" + server.address().port;
const errors = [];
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const measured = Array.from({ length: 6 }, () => ({
  screens: [],
  input: 0,
  taps: [],
  cta: "✓",
  scroll: 0,
  x: 0,
}));
async function test(o, de, dark, big) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "no-preference",
  });
  p.setDefaultTimeout(4500);
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  const m = measured[o];
  const phone = p.locator(".ak-phone");
  const el = (a, v) =>
    p
      .locator(
        '[data-act="' +
          a +
          '"]' +
          (v === undefined ? "" : '[data-v="' + v + '"]'),
      )
      .first();
  const click = (a, v) =>
    !de && !big && !dark
      ? el(a, v).click()
      : el(a, v).evaluate((b) => b.click());
  const shot = async (label) =>
    phone.screenshot({
      path: output + "OP" + o + "-" + label + ".png",
      animations: "disabled",
    });
  await p.goto(
    url +
      "/onboarding/op/?o=" +
      o +
      "&lang=" +
      (de ? "de" : "en") +
      "&theme=" +
      (dark ? "dark" : "light") +
      "&text=" +
      (big ? 150 : 100),
  );
  await p.evaluate(() => document.fonts.ready);
  await p.clock.install();
  await p.clock.pauseAt(new Date(Date.now() + 2000));
  for (let path = 0; path < (o ? 3 : 2); path++) {
    const shared = path > 0,
      paid = path === 2;
    const capture = path === (o ? 2 : 1) && !de && !dark && !big;
    let taps = 0,
      screens = 0,
      scroll = 0;
    const tap = async (a, v) => {
      taps++;
      await click(a, v);
    };
    async function measure(name, extra = false) {
      const data = await phone.evaluate((f) => {
        const a = f.querySelector(".scroll"),
          b = f.querySelector("[data-act=buy]"),
          r = f.getBoundingClientRect();
        const bad = [document.documentElement, f, ...f.querySelectorAll("*")]
          .filter(
            (x) =>
              x.clientWidth &&
              x.scrollWidth > x.clientWidth &&
              !x.matches("input") &&
              getComputedStyle(x).display !== "inline",
          )
          .map((x) => [x.tagName, x.className, x.scrollWidth - x.clientWidth]);
        return [
          f.dataset.step,
          bad,
          a.scrollHeight > a.clientHeight + 1,
          !b ||
            (b.getBoundingClientRect().bottom <= r.bottom &&
              b.getBoundingClientRect().top >= r.top),
          r.width,
          r.height,
        ];
      });
      assert.equal(data[0], name);
      assert.deepEqual(
        data[1],
        [],
        [o, de, dark, big, name, JSON.stringify(data[1])].join(" "),
      );
      assert.deepEqual(data.slice(-2), [390, 844]);
      if (!extra) {
        screens++;
        scroll += Number(data[2]);
      }
      if (name === "pay") {
        assert(data[3]);
        assert.equal(await phone.locator("[data-act=buy]").count(), 1);
      }
      if (capture && !extra) await shot(name);
    }
    await click("restart");
    await measure("entry");
    assert.equal(await phone.locator("input").count(), 1);
    const input = phone.locator("input");
    if (o) {
      assert(!(await phone.locator(".staples").isVisible()));
      await input.focus();
      assert(await phone.locator(".staples").isVisible());
      await el("quick").click();
      assert(
        !(await el("remove").evaluate((x) =>
          getComputedStyle(x).textDecoration.includes("line-through"),
        )),
      );
      await el("remove").click();
      assert.equal(await p.locator("[data-act=remove]").count(), 0);
    }
    await input.fill(de ? "6 Eier, 2x Milch, Brot" : "6 eggs, 2x milk, Bread");
    await click("add");
    await tap("next");
    await measure("who");
    if (o) assert.equal(await phone.locator("[data-act=who]").count(), 5);
    await tap("who", shared ? 1 : 0);
    if (o) {
      await measure("stores");
      if (shared) {
        await p.locator("#store").fill(de ? "rew" : "cos");
        await click("shop", de ? "REWE" : "Costco");
        await click("shop", de ? "dm" : "Target");
        assert.equal(await phone.locator(".badge a").count(), 2);
        if (capture) await shot("stores");
      }
      await tap("next");
    }
    await measure("day", !o);
    await tap("day", 5);
    await measure(o ? "reminder" : "day");
    await tap("save");
    await measure("heard");
    assert.equal(await phone.locator("[data-act=heard]").count(), 12);
    await tap("heard", "skip");
    await measure("labor");
    if (o) {
      await p.clock.runFor(1700);
      assert.equal(await phone.locator(".task.ready").count(), 3);
      if (capture) await shot("progress");
      await p.clock.runFor(1700);
    } else await p.clock.runFor(1600);
    await measure("pay");
    if (big && dark && de && shared && !paid) await shot("de-large");
    if (o) {
      assert(
        await el("close").evaluate((x, de) => {
          const c = getComputedStyle(x);
          return (
            x.ariaLabel === (de ? "Schließen" : "Close") &&
            c.backgroundColor === "rgba(0, 0, 0, 0)" &&
            c.borderWidth === "0px" &&
            c.color === getComputedStyle(x.closest(".ak-phone")).color &&
            x.offsetWidth >= 44 &&
            x.offsetHeight >= 44
          );
        }, de),
      );
      if (paid) {
        const initial = await phone.locator(".sceneTitle b").innerText();
        await p.clock.runFor(4500);
        assert.notEqual(
          await phone.locator(".sceneTitle b").innerText(),
          initial,
        );
        await measure("pay", true);
        if (o === 2) await click("demo", 2);
        if (o === 3) await click("demo", 0);
        const labels = de
          ? [
              "Jährlich abschließen · 24,99 €",
              "Monatlich abonnieren · 3,99 €",
              "Lifetime kaufen · 149,99 €",
            ]
          : [
              "Subscribe yearly · $24.99",
              "Subscribe monthly · $3.99",
              "Buy Lifetime · $149.99",
            ];
        for (const j of [0, 1, 2, 0]) {
          if (j === 2 && [1, 5].includes(o)) await click("expand");
          await click("plan", j);
          assert.equal(await el("buy").innerText(), labels[j]);
          await measure("pay", true);
        }
      }
    }
    await tap(paid ? "buy" : "close");
    if (paid) {
      await measure("juice");
      await tap("signup");
      await measure("invite");
      await tap("send");
    }
    await measure("consent");
    if (o) {
      assert(
        !/PostHog|random ID|device ID|paste|Zahlungspflichtig/i.test(
          await phone.innerText(),
        ),
      );
      const choices = await phone
        .locator("[data-act=consent]")
        .evaluateAll((xs) =>
          xs.map((x) => [x.innerText, x.offsetTop, x.offsetHeight]),
        );
      assert.deepEqual(
        choices.map((x) => x[0]),
        de ? ["Zustimmen", "Ablehnen"] : ["Accept", "Decline"],
      );
      assert(choices[1][1] >= choices[0][1] + choices[0][2]);
    }
    await tap("consent", paid ? 1 : 0);
    if (o) {
      await measure("welcome");
      await tap("open");
    }
    await measure("list");
    assert.equal(await phone.locator("[data-act=tick]").count(), 3);
    if (o) {
      assert.equal(
        await phone.locator("[data-act=invite]").count(),
        Number(shared),
      );
      if (paid)
        assert(
          await phone
            .locator(".app")
            .innerText()
            .then((x) => x.includes(de ? "Angemeldet" : "Signed in")),
        );
      if (shared && !paid) {
        await click("invite");
        await click("signup");
        await click("send");
        await measure("list", true);
      }
    }
    if (big) m.scroll = Math.max(m.scroll, scroll);
    for (const [k, v] of Object.entries({ screens, taps })) {
      if (m[k][path] != null) assert.equal(m[k][path], v);
      m[k][path] = v;
    }
  }
  if (o) {
    await click("restart");
    await click("next");
    await click("who", 0);
    await p.locator("#store").fill("Corner bakery");
    await click("custom");
    assert.equal(await phone.locator(".badge a").count(), 0);
    await click("shop", "Corner bakery");
    await click("next");
    await click("day", 7);
    await click("no");
    await click("heard", "Other");
    await p.clock.runFor(3400);
    await click("buy");
    await click("signup");
    assert.equal(await phone.getAttribute("data-step"), "consent");
    await click("consent", 0);
    await click("open");
    assert.equal(
      await phone.locator("[data-act=tick],[data-act=invite]").count(),
      0,
    );
    await click("restart");
    await p.emulateMedia({ reducedMotion: "reduce" });
    for (const target of ["juice", "consent", "welcome", "list", "pay"]) {
      await click("jump", target);
      assert.equal(await phone.getAttribute("data-step"), target);
    }
    const current = await phone.locator(".sceneTitle").innerText();
    await p.clock.runFor(4600);
    assert.equal(await phone.locator(".sceneTitle").innerText(), current);
    assert.equal(
      await phone.evaluate((x) => x.getAnimations({ subtree: true }).length),
      0,
    );
  }
  await p.close();
}
try {
  browser = await chromium.launch({
    executablePath: process.env.VERIFY_CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  for (let o = 0; o <= 5; o++) {
    for (const de of [false, true])
      await Promise.all(
        [0, 1, 2, 3].map((n) => test(o, de, !!(n & 1), !!(n & 2))),
      );
    console.log(o, measured[o]);
  }
  assert.deepEqual(errors, []);
  for (const row of measured)
    for (const k of ["screens", "taps"])
      row[k] = row[k].join("/") + (row[k].length === 2 ? "/–" : "");
  const file = new URL("metrics.json", import.meta.url);
  if (process.argv.includes("--record"))
    await writeFile(file, JSON.stringify(measured) + "\n");
  else assert.deepEqual(measured, JSON.parse(readFileSync(file)));
  execFileSync("git", [
    "diff",
    "--exit-code",
    "origin/prototype/or-onboarding-refined",
    "--",
    "../",
    ":(exclude)../index.html",
    ":(exclude)../src-op",
    ":(exclude)../assets/op.*",
    ":(exclude)../onboarding/op",
  ]);
  console.log(
    "PASS · 136 measured routes + 40 empty solo subscriptions, no console errors or overflow",
  );
} finally {
  await browser?.close();
  server.close();
}
