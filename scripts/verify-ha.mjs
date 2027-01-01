import { createServer } from "node:http";
import { readFileSync, mkdirSync, statSync } from "node:fs";
import { resolve, extname } from "node:path";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(
  new URL("../prototypes/src-ha/package.json", import.meta.url),
)("playwright");
const root = new URL("../prototypes/", import.meta.url).pathname;
const out = process.env.VERIFY_OUT || "/tmp/verify-ha";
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
  await page.goto(url);
  await page.locator('a[href="/heard/ha/"]').waitFor();
  const phone = page.locator(".ak-phone");
  const load = async (q) => {
    await page.goto(url + "/heard/ha/?" + q);
    await phone.waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  const click = (selector) => page.locator(selector).click();
  const act = (id = "next") => click('[data-act="' + id + '"]');
  const source = (i) => click('[data-source="' + i + '"]');
  const state = () => phone.getAttribute("data-step");
  const jump = (id) => click('[data-jump="' + id + '"]');
  const inspect = () =>
    phone.evaluate((el) => {
      const view = el.querySelector(".scroll").getBoundingClientRect();
      const bad = [];
      const box = el.getBoundingClientRect();
      for (const node of [el, ...el.querySelectorAll("*")]) {
        if (
          (node.scrollWidth > node.clientWidth + 1 && node.clientWidth) ||
          (node.scrollHeight > node.clientHeight + 1 &&
            node.clientHeight &&
            !node.matches(".scroll,input"))
        )
          bad.push(node.className || node.tagName);
        if (node.matches("button,h3,h4,p,strong,small,span")) {
          const r = node.getBoundingClientRect();
          if (
            r.left < box.left ||
            r.right > box.right ||
            (!node.closest(".scroll") &&
              (r.bottom > box.bottom || r.top < box.top))
          )
            bad.push(node.innerText);
        }
      }
      const all = [...el.querySelectorAll("[data-source]")];
      const count = all.filter((b) => {
        const r = b.getBoundingClientRect();
        return r.top >= view.top && r.bottom <= view.bottom;
      }).length;
      return {
        count,
        bad,
        w: box.width,
        h: box.height,
        ids: all.map((b) => b.dataset.source),
      };
    });
  let baseline;
  for (const o of ["today", "ha1", "ha2", "ha3", "ha4", "ha5"]) {
    let seen = {},
      ids;
    for (const lang of ["en", "de"])
      for (const theme of ["light", "dark"])
        for (const text of [100, 310]) {
          const key = [o, lang, theme, text].join("-");
          await load(new URLSearchParams({ o, lang, theme, text }));
          await page.mouse.move(0, 0);
          await phone.screenshot({ path: out + "/" + key + ".png" });
          const m = await inspect();
          assert.deepEqual([m.w, m.h], [390, 844]);
          assert.deepEqual(m.bad, [], key + " " + m.bad);
          assert.equal(m.ids.length, o === "today" ? 0 : 8);
          if (o !== "today") assert.equal(m.ids.at(-1), "7");
          if (ids) assert.deepEqual(m.ids, ids);
          ids = m.ids;
          if (text === 100) {
            assert.equal(m.count, seen[lang] ?? m.count);
            seen[lang] = m.count;
          }
          if (o === "ha5") {
            await source(2);
            await page.mouse.move(0, 0);
            assert.equal(
              await phone.locator("input").getAttribute("maxlength"),
              "40",
            );
            await phone.screenshot({ path: out + "/" + key + "-follow.png" });
            assert.deepEqual((await inspect()).bad, []);
          }
        }
    await load("o=" + o);
    await jump("start");
    let taps = 0,
      editor;
    while ((await state()) !== "list") {
      const step = await state();
      if (step === "who" && !editor) {
        editor = taps;
        await click("[data-add=milk]");
      } else if (step === "ask") await source(0);
      else await act();
      assert(++taps < 16);
    }
    if (!baseline) baseline = { editor, taps };
    const seconds = taps * 1.5 + 20 + (taps > baseline.taps ? 5 : 0);
    const row = [
      o === "today" ? "Today" : o.toUpperCase(),
      "+" + (editor - baseline.editor),
      "+" + (taps - baseline.taps),
      String(taps),
      seconds + " s",
      o === "today" ? "—" : seen.en + " / " + seen.de,
      "0 / 0",
    ];
    console.log(row.join(" | "));
    if (!process.argv.includes("--print"))
      assert.deepEqual(
        await page.locator("#" + o + " td").allTextContents(),
        row,
      );
    if (["ha1", "ha2", "ha5"].includes(o)) {
      await load("o=" + o + "&flow=six");
      await act("skip");
      assert.equal(await state(), o === "ha1" ? "who" : "name");
      await act("back");
      await source(o === "ha5" ? 7 : 1);
      if (o === "ha5") {
        await phone.locator("input").fill("Demo");
        await act();
      }
      assert.equal(await state(), o === "ha1" ? "who" : "name");
    }
    if (o === "ha3") {
      await jump("reset");
      await source(2);
      assert.equal(await phone.locator("[aria-pressed=true]").count(), 1);
      await act();
      assert.equal(await state(), "account");
    }
    if (o === "ha4") {
      await act("dismiss");
      assert.equal(await phone.locator(".card").count(), 0);
      await jump("reset");
      await source(1);
      assert.equal(await phone.locator(".card").count(), 0);
    }
    await jump("start");
    await act();
    await act("decline");
    assert.equal(await state(), "who");
    assert.equal(await phone.locator("[data-source]").count(), 0);
    await act("join");
    await act();
    assert.equal(await state(), "list");
    assert.equal(await phone.locator("[data-source]").count(), 0);
  }
  await load("o=ha2&lang=de&theme=dark&text=310&flow=six");
  await source(0);
  for (const step of [
    "name",
    "stores",
    "need",
    "account",
    "invite",
    "premium",
  ]) {
    assert.equal(await state(), step);
    await act();
  }
  assert.equal(await state(), "list");
  await jump("join");
  await act();
  assert.equal(await phone.locator("[data-source]").count(), 0);
  assert.deepEqual(errors, []);
  console.log("56 screenshots in " + out);
} finally {
  await browser.close();
  server.close();
}
