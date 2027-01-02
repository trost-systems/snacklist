import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { extname, resolve } from "node:path";
const base = fileURLToPath(new URL("../", import.meta.url));
const output = fileURLToPath(
  new URL("../../docs/screenshots/oq/", import.meta.url),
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
const measured = Array.from({ length: 4 }, () => ({
  cta: "✓",
  scroll: 0,
  x: 0,
}));
let passed = 0;
async function test(o, de, dark, big) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "no-preference",
  });
  p.setDefaultTimeout(10000);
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
  let realClicks = false;
  const click = (a, v) =>
    !de && !big && !dark && realClicks
      ? el(a, v).click()
      : el(a, v).evaluate((b) => b.click());
  const shot = async (label) =>
    phone.screenshot({
      path: output + "OQ" + o + "-" + label + ".png",
      animations: "disabled",
    });
  await p.goto(
    url +
      "/onboarding/oq/?o=" +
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
  const body = () => phone.innerText();
  for (const path of [
    "free",
    "paid",
    "solo",
    "soloPaid",
    ...(o ? ["declineInvite"] : []),
  ]) {
    realClicks = path === "paid";
    const shared = !path.startsWith("solo"),
      paid = !["free", "solo"].includes(path);
    const capture = path === "paid" && !de && !dark && !big;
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
      if (capture && !extra)
        await shot(
          name === "invite" && (await el("send").count()) ? "send" : name,
        );
    }
    await click("restart");
    await measure("entry");
    const input = phone.locator("input");
    if (shared) {
      assert(!(await phone.locator(".staples").isVisible()));
      await input.focus();
      assert(await phone.locator(".staples").isVisible());
      await click("quick");
      await click("remove");
      assert.equal(await el("remove").count(), 0);
      await input.fill(
        de ? "6 Eier, 2x Milch, Brot" : "6 eggs, 2x milk, Bread",
      );
      await click("add");
    }
    await tap("next");
    await measure("who");
    await tap("who", shared ? 1 : 0);
    await measure("stores");
    if (shared) {
      await p.locator("#store").fill(de ? "rew" : "cos");
      await click("shop", de ? "REWE" : "Costco");
      await click("shop", de ? "dm" : "Target");
      if (o) {
        assert.doesNotMatch(await body(), /app linked|app verknüpft/i);
        assert.equal(await phone.locator(".badge").count(), 0);
      }
      if (capture) await shot("stores");
    }
    await tap("next");
    await measure("day");
    await tap("day", 5);
    await measure("reminder");
    await tap(shared ? "save" : "no");
    await measure("heard");
    assert.equal(await phone.locator("[data-act=heard]").count(), 12);
    await tap("heard", "skip");
    if (o) {
      await measure("tools");
      if (shared) {
        await click("tool", "Claude");
        await click("tool", "Siri");
        if (capture) await shot("tools");
      }
      await tap("next");
      await measure("follow");
      if (o === 2) await tap("next");
      else await tap("follow", +shared);
    }
    await measure("labor");
    await p.clock.runFor(3400);
    await measure("pay");
    if (big && dark && de && path === "paid") await shot("de-large");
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
      const names = de
        ? ["Familie Müller", "Grillen", "Fußballverein"]
        : ["The Smiths", "BBQ", "Football club"];
      assert.doesNotMatch(
        await body(),
        /^LIVE\b|● LIVE|[Aa][Ii] (?:and|&) API|KI (?:und|&) API|[Ss]ave.*%|[Ss]paren|[Bb]est value|statt|Zahlungspflichtig/m,
      );
      assert.equal(await phone.locator(".live,.deal").count(), 0);
      assert.deepEqual(
        await phone.locator(".showcase button").allTextContents(),
        names,
      );
      assert.equal(await el("restore").count(), 1);
      assert.equal(await el("plan", 0).getAttribute("aria-pressed"), "true");
      const tops = await phone
        .locator(".tiers button")
        .evaluateAll((nodes) => nodes.map((b) => b.offsetTop));
      assert.equal(new Set(tops).size, o === 2 ? 3 : 1);
      if (path === "paid") {
        for (const name of names) {
          assert.equal(await phone.locator(".sceneTitle b").innerText(), name);
          await measure("pay", true);
          await p.clock.runFor(4500);
        }
        const copy = de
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
        for (const i of [0, 1, 2, 0]) {
          if (
            i ||
            (await el("plan", 0).getAttribute("aria-pressed")) !== "true"
          )
            await click("plan", i);
          assert.equal(await el("buy").textContent(), copy[i]);
          await measure("pay", true);
        }
      }
    }
    if (paid) {
      await tap("buy");
      await measure("juice");
      if (o) {
        assert.equal(await phone.locator("button").count(), 1);
        assert.match(await el("next").innerText(), /Continue|Weiter/);
        assert.equal(await el("signup").count(), 0);
        await tap("next");
        if (shared) {
          await measure("invite");
          await tap("decision", +(path === "paid"));
        }
        await measure("signup");
        if (path === "paid")
          assert.match(await body(), /Sign up first|Zuerst anmelden/);
        else {
          assert.equal(await phone.locator("li").count(), 3);
          assert.match(await body(), /backed up|sichern/);
          if (!de && !dark && !big && shared) await shot("benefits");
        }
      }
      await tap(path === "declineInvite" ? "later" : "signup");
      if (path === "paid") {
        await measure("invite");
        await tap("send");
      }
    } else await tap("close");
    await measure("consent");
    if (o) {
      assert.doesNotMatch(
        await phone.textContent(),
        /invite codes?|einladungscodes?/i,
      );
      assert.doesNotMatch(
        await body(),
        /posthog|random id|device id|zufällige Kennung/i,
      );
      assert(
        await phone.locator("footer").evaluate((f) => {
          const [a, b] = f.children;
          return (
            a.dataset.v === "1" &&
            b.dataset.v === "0" &&
            a.offsetTop + a.offsetHeight <= b.offsetTop &&
            a.offsetWidth === b.offsetWidth
          );
        }),
      );
    }
    await tap("consent", +paid);
    await measure("welcome");
    await tap("open");
    await measure("list");
    if (["free", "paid"].includes(path)) {
      const result = screens + " / " + taps;
      if (m[path]) assert.equal(m[path], result);
      m[path] = result;
      if (big) m.scroll = Math.max(m.scroll, scroll);
    }
    if (o) {
      assert.doesNotMatch(
        await body(),
        /reminder|erinnerung|app linked|app verknüpft|Costco|REWE|◷/i,
      );
      assert.match(
        await phone.locator(".activation").innerText(),
        shared ? /Claude, Siri/ : /Alexa/,
      );
      assert.equal(
        await phone.locator("[data-act=tick]").count(),
        shared ? 3 : 0,
      );
      if (path === "free") {
        await click("invite");
        await measure("signup", true);
        await click("signup");
        await measure("invite", true);
        await click("send");
        await measure("list", true);
      }
      if (path === "paid") {
        if (o !== 2) {
          await click("setup");
          await click("connect", "Claude");
          await click("tab", 0);
          assert.doesNotMatch(
            await phone.locator(".activation").innerText(),
            /Claude/,
          );
        }
        await input.fill("Kiwi");
        await click("add");
        await click("rename", 3);
        await phone.locator("#rename").fill("Pear");
        await click("apply");
        await click("tick", 3);
        assert.match(await el("tick", 3).innerText(), /Pear/);
        await click("tab", 1);
        await measure("list", true);
        await click("tab", 0);
      }
    }
    passed++;
  }
  if (o) {
    await p.emulateMedia({ reducedMotion: "reduce" });
    await click("jump", "welcome");
    await measureStatic();
    async function measureStatic() {
      assert(
        await phone
          .locator(".party")
          .evaluate(
            (x) =>
              x.getAnimations({ subtree: true }).length === 0 &&
              x.querySelectorAll("i").length === 18,
          ),
      );
    }
  }
  await p.close();
}
try {
  browser = await chromium.launch({
    executablePath: process.env.VERIFY_CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  for (const o of [1, 2, 3, 0]) {
    for (const de of [false, true])
      await Promise.all(
        [0, 1, 2, 3].map((n) => test(o, de, !!(n & 1), !!(n & 2))),
      );
    console.log(o, measured[o]);
  }
  assert.deepEqual(errors, []);
  const file = new URL("metrics.json", import.meta.url);
  if (process.argv.includes("--record"))
    await writeFile(file, JSON.stringify(measured) + "\n");
  else assert.deepEqual(measured, JSON.parse(readFileSync(file)));
  execFileSync("git", [
    "diff",
    "--exit-code",
    "origin/prototype/op-onboarding-paywall",
    "--",
    "../",
    ":(exclude)../index.html",
    ":(exclude)../src-oq",
    ":(exclude)../assets/oq.*",
    ":(exclude)../onboarding/oq",
  ]);
  console.log(
    "PASS",
    passed,
    "routes, zero horizontal overflow or console errors",
  );
} finally {
  await browser?.close();
  server.close();
}
