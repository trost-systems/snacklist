import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { extname, resolve } from "node:path";
const base = fileURLToPath(new URL("../", import.meta.url));
const output = fileURLToPath(
  new URL("../../docs/screenshots/od/", import.meta.url),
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
const measured = Array.from({ length: 6 }, () => [0, 0, 0, Infinity, 0]);
const sample =
  "6 eggs, 2x milk, Bread, Bananas, Pasta, Tomatoes, Cheese, Rice, Basil, Apples, Coffee, Tea, Butter, Flour, Salt";
async function check(o, lang, theme, size) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const tag = `OD${o}-${lang}-${theme}-${size}`;
  p.on("pageerror", (e) => errors.push([tag, e.message]));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push([tag, m.text()]);
  });
  p.setDefaultTimeout(4500);
  await p.goto(
    url + `/onboarding/od/?o=${o}&lang=${lang}&theme=${theme}&text=${size}`,
  );
  await p.evaluate(() => document.fonts.ready);
  const phone = p.locator(".ak-phone");
  const measure = measured[o];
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
    taps++;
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
    if (count && info.scroll) overflow++;
    if (name === "list" && size === 100)
      measure[3] = Math.min(measure[3], info.rows);
    if (
      (lang === "en" &&
        theme === "light" &&
        size === 100 &&
        (count || name === "labor")) ||
      (lang === "de" && theme === "dark" && size === 150 && name === "pay")
    )
      await phone.screenshot({ path: output + tag + "-" + name + ".png" });
  }
  try {
    for (; screens < 12; ) {
      const step = await phone.getAttribute("data-step");
      screens++;
      await inspect(step, step !== "inline" && step !== "labor");
      if (step === "list") break;
      switch (step) {
        case "entry":
          input = taps;
          await p.fill(
            "textarea",
            lang === "de"
              ? "6 Eier, 2x Milch, Brot, Bananen, Nudeln, Tomaten, Käse, Reis, Basilikum, Äpfel, Kaffee, Tee, Butter, Mehl, Salz"
              : sample,
          );
          await click("next");
          break;
        case "partner":
          await click("who", 2);
          break;
        case "handoff":
          await click("next");
          break;
        case "household":
          await click("who", 0);
          break;
        case "day":
          await click("day", 5);
          if (o === 5) await click("next");
          break;
        case "inline":
          await click("day", 5);
          await inspect("expanded");
          await click("save");
          break;
        case "reminder":
          if (o === 4) await click("preset", 1);
          else await click("save");
          break;
        case "heard":
          assert.equal(await phone.locator(".choices button").count(), 11);
          await click("heard", "Instagram");
          break;
        case "labor":
          await p.waitForSelector("[data-step=pay]");
          break;
        case "pay":
          await click("close");
          break;
        case "consent":
          await click("consent", 0);
          break;
        case "offer":
          await click("picker");
          screens++;
          await click("day", 5);
          await inspect("picker");
          await click("save");
          break;
        default:
          throw Error(step);
      }
    }
    assert.equal(await phone.getAttribute("data-step"), "list");
    assert.equal(await phone.locator("[data-act=tick]").count(), 15);
    assert.ok(await phone.getByText(/Fri 1[89]:00|Fr 1[89]:00/).count());
    if (measure[0])
      assert.deepEqual([screens, input, taps], measure.slice(0, 3));
    measure.splice(0, 3, screens, input, taps);
    if (size === 150) measure[4] = Math.max(measure[4], overflow);
    await click("tick", 0);
    await p.reload();
    assert.equal(
      await phone
        .locator("[data-act=tick]")
        .first()
        .getAttribute("aria-pressed"),
      "true",
    );
    await click("jump", "pay");
    await click("account");
    await inspect("account", false);
    await click("cancel");
    await click("restart");
    await click("jump", "entry");
    await click("next");
    assert.notEqual(await phone.getAttribute("data-step"), "entry");
    if (o) {
      await click("restart");
      await click("jump", o === 3 ? "inline" : "day");
      await click("day", 7);
      if (o === 5) await click("next");
      await p.selectOption("select", "2");
      if (o === 4) await click("custom");
      await inspect("variable", false);
      await click("offset", 0);
      await phone.locator("[data-wheel=minute]").press("ArrowUp");
      assert.match(await p.textContent("#time"), /19:01/);
      await click("no");
      await click("jump", "entry");
      if (o === 3) {
        await p
          .locator("textarea")
          .evaluate((el) =>
            el.dispatchEvent(new Event("paste", { bubbles: true })),
          );
        await p.fill("textarea", "Bread, Milk");
        assert.equal(await p.locator("#chips .chip").count(), 2);
        assert.match(await p.textContent("#chips"), /Pasted|Eingefügt/);
      }
      if (o === 5) {
        await click("staple");
        assert.ok(await p.inputValue("textarea"));
        await click("jump", "day");
        await click("day", 0);
        await click("day", 3);
        await click("next");
        assert.match(await p.textContent("#time"), /Mon, Thu|Mo, Do/);
        await click("offset", 1);
        assert.match(await p.textContent("#time"), /Sun, Wed|So, Mi/);
      }
    }
    await click("jump", "list");
    await click("account");
    await inspect("guestAccount", false);
  } catch (e) {
    console.error(tag, e.message, errors);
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
      for (const theme of ["light", "dark"]) {
        await Promise.all(measured.map((_, o) => check(o, lang, theme, size)));
        console.log(lang, theme, size, "passed");
      }
  console.log(measured);
  assert.deepEqual(errors, []);
  const file = new URL("metrics.json", import.meta.url);
  if (process.argv.includes("--record"))
    await writeFile(file, JSON.stringify(measured) + "\n");
  else assert.deepEqual(measured, JSON.parse(await readFile(file)));
} finally {
  await browser?.close();
  server.close();
}
