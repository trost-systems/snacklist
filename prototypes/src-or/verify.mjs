import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { extname, resolve } from "node:path";
const base = fileURLToPath(new URL("../", import.meta.url));
const output = fileURLToPath(
  new URL("../../docs/screenshots/or/", import.meta.url),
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
const measured = Array.from({ length: 6 }, () =>
  Array.from({ length: 2 }, () => [0, 0, 0, Infinity, 0]),
);
const sample =
  "6 eggs, 2x milk, Bread, Bananas, Pasta, Tomatoes, Cheese, Rice, Basil, Apples, Coffee, Tea, Butter, Flour, Salt";
async function check(o, lang, theme, size, shared) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const tag = `OR${o}-${lang}-${theme}-${size}`;
  p.on("pageerror", (e) => errors.push([tag, e.message]));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push([tag, m.text()]);
  });
  p.setDefaultTimeout(4500);
  await p.goto(
    url + `/onboarding/or/?o=${o}&lang=${lang}&theme=${theme}&text=${size}`,
  );
  await p.evaluate(() => document.fonts.ready);
  const phone = p.locator(".ak-phone");
  const measure = measured[o][+shared];
  let taps = 0,
    input,
    screens = 0,
    overflow = 0;
  const click = async (a, v) => {
    const sel =
      `[data-act="${a}"]` + (v === undefined ? "" : `[data-v="${v}"]`);
    await p
      .locator(sel)
      .first()
      .evaluate((b) => {
        if (b.disabled) throw Error("disabled " + b.outerHTML);
        b.click();
      });
    if (counting) taps++;
  };
  async function inspect(name, count = true) {
    const info = await phone.evaluate((f) => {
      const clip = f.querySelector(".scroll"),
        box = f.getBoundingClientRect();
      const bad = [];
      if (
        document.documentElement.scrollWidth > 390 ||
        box.width !== 390 ||
        box.height !== 844
      )
        bad.push([document.documentElement.scrollWidth, box.width, box.height]);
      for (const el of [f, ...f.querySelectorAll("*:not(.under *)")]) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1)
          bad.push([
            "width",
            el.outerHTML.slice(0, 100),
            el.scrollWidth,
            el.clientWidth,
          ]);
      }
      const r = clip.getBoundingClientRect();
      const rows = [...clip.querySelectorAll("[data-act=tick]")].filter(
        (x) => x.getBoundingClientRect().bottom <= r.bottom,
      ).length;
      const top = clip.scrollTop;
      for (const b of f.querySelectorAll("button:not(.under *)")) {
        const bounds = clip.contains(b) ? r : box;
        if (clip.contains(b))
          clip.scrollTop += b.getBoundingClientRect().top - r.top;
        const rect = b.getBoundingClientRect();
        if (
          rect.top < bounds.top - 1 ||
          rect.bottom > bounds.bottom + 1 ||
          rect.left < box.left ||
          rect.right > box.right ||
          b.scrollHeight > b.clientHeight + 1
        )
          bad.push(["clip", b.outerHTML.slice(0, 110)]);
      }
      clip.scrollTop = top;
      return { bad, rows, scroll: clip.scrollHeight > clip.clientHeight + 1 };
    });
    assert.deepEqual(
      info.bad,
      [],
      tag + " " + name + " " + JSON.stringify(info.bad),
    );
    if (info.scroll && (name === "day" && inlineDay ? !count : count))
      overflow++;
    if (count) screens++;
    assert.equal(await phone.getAttribute("data-step"), name, tag);
    if (o)
      assert.doesNotMatch(
        await phone.innerText(),
        /PostHog|random ID|device ID|paste|Zahlungspflichtig|Zufalls-ID|Geräte-ID|einfüg/i,
      );
    if (name === "list" && size === 100)
      measure[3] = Math.min(measure[3], info.rows);
    if (
      count &&
      ((lang === "en" &&
        theme === "light" &&
        size === 100 &&
        (!shared || ["pay", "list", "invite"].includes(name)) &&
        name !== "labor") ||
        (lang === "de" &&
          theme === "dark" &&
          size === 150 &&
          name === "pay" &&
          shared))
    ) {
      await phone.screenshot({
        path: output + tag + (shared ? "-shared" : "") + "-" + name + ".png",
        animations: "disabled",
      });
    }
  }
  const inlineDay = [2, 5].includes(o);
  let counting = false;
  const field = phone.locator(o ? "input" : "textarea");
  try {
    await inspect("entry");
    input = taps;
    assert.equal(await field.count(), 1);
    if (o) {
      await field.fill(lang === "en" ? "6 eggs, 2x mi" : "6 Eier, 2x mi");
      await click("suggest");
      assert.equal(await phone.locator("[data-act=tick]").count(), 2);
      assert.match(await phone.innerText(), /2x (Milk|Milch)/);
      await click("restart");
      await field.fill("6 eggs, 2x milk");
      await field.press("Enter");
      assert.equal(await phone.locator("[data-act=tick]").count(), 2);
      await field.fill(sample.split(",").slice(2).join(","));
      await click("add");
      assert.equal(await phone.locator("[data-act=tick]").count(), 15);
    } else await field.fill(sample);
    counting = true;
    await click("next");
    if (o) {
      await inspect("who");
      await click("who", shared ? 1 : 0);
      if (shared && o === 5) {
        await inspect("who", false);
        await click("next");
      }
      if (shared && o === 1) {
        await inspect("invite");
        await click("next");
      }
    }
    await inspect("day");
    await click("day", 5);
    if (inlineDay) {
      await inspect("day", false);
      if (lang === "en" && theme === "light" && size === 100 && !shared)
        await phone.screenshot({ path: output + tag + "-inline.png" });
    } else await inspect("reminder");
    await click("save");
    await inspect("heard");
    assert.equal(await phone.locator("[data-act=heard]").count(), 12);
    await click("heard", "skip");
    if (shared && o === 3) {
      await inspect("invite");
      await click("next");
    }
    if (o !== 5) await inspect("labor");
    else assert.ok(await phone.locator("progress").count());
    await p.waitForSelector("[data-step=pay]", { timeout: 10000 });
    await inspect("pay");
    if (o) {
      const close = phone.locator("[data-act=close]");
      const rect = await close.boundingBox(),
        box = await phone.boundingBox();
      assert.ok(
        rect.width >= 44 &&
          rect.height >= 44 &&
          rect.y >= box.y &&
          rect.y + rect.height <= box.y + 844 &&
          rect.x > box.x + 300,
      );
      assert.equal(
        await close.getAttribute("aria-label"),
        lang === "en" ? "Close" : "Schließen",
      );
      assert.equal(await phone.locator(".primary").count(), 1);
      assert.equal(
        /shared|gemeinsame|teilen|einladen/i.test(await phone.innerText()),
        shared,
      );
      counting = false;
      for (const i of [0, 1, 2]) {
        await click("plan", i);
        assert.equal(
          await phone
            .locator("[data-act=buy]")
            .innerText()
            .then((x) => x.replace(/\s+/g, " ")),
          (lang === "en"
            ? [
                "Subscribe yearly · $24.99",
                "Subscribe monthly · $3.99",
                "Buy Lifetime · $149.99",
              ]
            : [
                "Jährlich abschließen · 24,99 €",
                "Monatlich abonnieren · 3,99 €",
                "Lifetime kaufen · 149,99 €",
              ])[i],
        );
        await inspect("pay", false);
      }
      await click("buy");
      await click("cancel");
      counting = true;
    }
    await click("close");
    await inspect("consent");
    if (o) {
      await phone.locator("summary").evaluate((b) => b.click());
      assert.ok(await phone.locator("details p").first().isVisible());
      await phone.locator("summary").evaluate((b) => b.click());
    }
    await click("consent", +shared);
    await inspect("list");
    assert.equal(await phone.locator("[data-act=tick]").count(), 15);
    if (o)
      assert.equal(
        await phone.locator("[data-act=invite]").count(),
        Number(shared && [2, 4].includes(o)),
      );
    measure[0] = screens;
    measure[1] = input;
    measure[2] = taps;
    if (size === 150) measure[4] = Math.max(measure[4], overflow);
    counting = false;
    await phone.locator("input").fill(o ? "Tea, Rice" : "Tea");
    await phone.locator("input").press("Enter");
    assert.equal(await phone.locator("[data-act=tick]").count(), o ? 17 : 16);
    await click("tick", 0);
    if (o) {
      await click("restart");
      await click("next");
      await click("who", 0);
      await click("day", 7);
      await click("no");
      await click("heard", "Other");
      await click("jump", "consent");
      await click("consent", 0);
      assert.equal(await phone.locator("[data-act=tick]").count(), 0);
      for (const i of [2, 3]) {
        await click("jump", "who");
        await click("who", i);
        if (size === 100 && theme === "light") {
          if (o === 1 || o === 3) {
            if (o === 3) await click("jump", "invite");
            await click("invite");
          } else if (o === 5) {
            await click("toggle");
            assert.equal(
              await phone
                .locator("[data-act=toggle]")
                .getAttribute("aria-pressed"),
              "true",
            );
          } else {
            await click("jump", "list");
            await click("invite");
            assert.equal(await phone.locator("[data-act=invite]").count(), 0);
          }
        }
        await click("jump", "pay");
        assert.match(
          await phone.innerText(),
          i === 2 ? /family|Familie/ : /roommates|WG/,
        );
      }
    }
  } catch (e) {
    console.error(tag, shared, e.message, errors);
    throw e;
  } finally {
    await p.close();
  }
}
try {
  browser = await chromium.launch({
    executablePath: process.env.VERIFY_CHROME || "/usr/bin/chromium",
  });
  for (const size of [100, 150])
    for (const lang of ["en", "de"])
      for (const theme of ["light", "dark"])
        for (const shared of [false, true]) {
          await Promise.all(
            measured.map((_, o) => check(o, lang, theme, size, shared)),
          );
          console.log(lang, theme, size, shared ? "shared" : "solo", "passed");
        }
  console.log(JSON.stringify(measured));
  assert.deepEqual(errors, []);
  const file = new URL("metrics.json", import.meta.url);
  if (process.argv.includes("--record"))
    await writeFile(file, JSON.stringify(measured) + "\n");
  else assert.deepEqual(measured, JSON.parse(await readFile(file)));
} finally {
  await browser?.close();
  server.close();
}
