import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { extname, resolve } from "node:path";
const base = fileURLToPath(new URL("../", import.meta.url));
const output = fileURLToPath(
  new URL("./node_modules/.cache/ob/", import.meta.url),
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
try {
  browser = await chromium.launch({
    slowMo: 20,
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
  page.on("requestfailed", (r) =>
    errors.push([r.url(), r.failure()?.errorText, page.url()]),
  );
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
  const prices = ["24,99 €", "3,99 €", "149,99 €"];
  const markets = {
    DE: [...prices, "2,08 €"],
    US: ["$24.99", "$3.99", "$149.99", "$2.08"],
    AU: ["A$39.99", "A$6.99", "A$229.99", "A$3.33"],
    GB: ["£21.99", "£3.99", "£129.99", "£1.83"],
  };
  const presets = {
    US: [
      "Walmart",
      "Aldi",
      "Publix",
      "Trader Joe's",
      "Costco",
      "Kroger",
      "Target",
    ],
    GB: ["Tesco", "Aldi", "Sainsbury's", "Boots", "M&S"],
    AU: ["Woolworths", "Coles", "Aldi"],
    DE: ["Aldi", "REWE", "Edeka", "Lidl", "dm", "Rossmann"],
  };
  const arb = async (lang) =>
    JSON.parse(
      await readFile(resolve(base, "../app/l10n/app_" + lang + ".arb")),
    );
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
    if (await phone.locator("[data-obw]").count())
      assert.doesNotMatch(
        await phone.innerText(),
        /Zahlungspflichtig|24[ -]?(hours?|Stunden)|MCP|ChatGPT|free forever/i,
      );
    checked++;
  }
  const baseUrl =
    "http://127.0.0.1:" + server.address().port + "/onboarding/ob/";
  page.on("request", (r) => {
    if (
      !r.url().startsWith("http://127.0.0.1:" + server.address().port + "/") ||
      r.method() !== "GET" ||
      ["fetch", "xhr", "ping"].includes(r.resourceType())
    )
      errors.push(r.url());
  });
  for (const variant of ["obw", "obr2b"]) {
    for (const mode of ["loop", "reduce", "off"]) {
      await page.emulateMedia({
        reducedMotion: mode === "reduce" ? "reduce" : "no-preference",
      });
      await page.goto(
        baseUrl +
          "?o=" +
          variant +
          (variant === "obr2b" ? "&lang=de&text=150&theme=light" : "") +
          (mode === "off" ? "&anim=0" : ""),
      );
      const checkClip = async (key) => {
        const clip = phone.locator('[data-clip="' + key + '"]');
        assert.ok(await clip.isVisible(), key);
        const animations = await clip.evaluate((el) =>
          el.getAnimations({ subtree: true }).map((a) => {
            const timing = a.effect.getTiming();
            return (
              timing.iterations === Infinity &&
              timing.duration >= 2000 &&
              timing.duration <= 4000 &&
              a.playState === "running"
            );
          }),
        );
        if (mode === "loop")
          assert.ok(animations.length >= 2 && animations.every(Boolean), key);
        else {
          assert.deepEqual(animations, []);
          assert.ok(
            await clip
              .locator(".clip-item")
              .evaluateAll((items) =>
                items.every(
                  (el) =>
                    getComputedStyle(el).opacity === "1" &&
                    getComputedStyle(el).transform === "none",
                ),
              ),
          );
        }
        if (mode === "off")
          assert.equal(new URL(page.url()).searchParams.get("anim"), "0");
        await layout();
        if (mode === "off" && variant === "obr2b") await shot(key + "-still");
      };
      await checkClip("paste");
      await phone.locator("textarea").fill("Kiwi, pears");
      assert.ok(await phone.locator("[data-clip=paste]").isHidden());
      await click("go", "partner");
      assert.equal(step(), "partner");
      await checkClip("premium");
      assert.match(
        await phone.locator("[data-clip=premium]").innerText(),
        /Kiwi/,
      );
      await click("answer", 0);
      assert.equal(step(), "handoff");
      await checkClip("live");
      await click("handoff", "later");
      assert.equal(step(), "labor");
      await page.waitForURL((u) => u.searchParams.get("step") === "pay", {
        timeout: 1800,
      });
      assert.equal(await phone.locator(".close").count(), 1);
      await click("jump", "setup");
      await checkClip("stores");
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  const consent = async (choice) => {
    assert.equal(step(), "consent");
    assert.equal(await phone.locator("input:checked").count(), 0);
    assert.ok(await button("consent").isDisabled());
    assert.match(await phone.innerText(), /PostHog.*EU/);
    assert.doesNotMatch(
      await phone.innerText(),
      /6 eggs|This demo sends|Diese Demo sendet/,
    );
    assert.equal(
      await page.evaluate(() => localStorage.length + sessionStorage.length),
      0,
    );
    assert.equal(await phone.locator("input[type=radio]").count(), 2);
    await phone.locator("input[value=" + choice + "]").check();
    await click("consent");
    assert.equal(step(), "list");
    assert.equal(
      await page.evaluate(() => localStorage.length + sessionStorage.length),
      0,
    );
  };
  for (const lang of ["en", "de"]) {
    for (const variant of ["obw", "obr2b"]) {
      await page.goto(
        baseUrl + "?o=" + variant + "&lang=" + lang + "&text=150",
      );
      await click("handoff", "join");
      assert.equal(step(), "join");
      assert.equal(await phone.locator("input").count(), 0);
      await click("sign", "join");
      await phone.locator("input").fill("246810");
      await phone.locator("input").press("Enter");
      assert.equal(step(), "partner");
      await click("answer", 2);
      assert.equal(step(), "labor");
      await page.waitForURL(
        (u) =>
          u.searchParams.get("step") ===
          (variant === "obw" ? "pay" : "consent"),
        { timeout: 1800 },
      );
      if (variant === "obw") await phone.locator(".close").click();
      await consent("no");
      assert.equal(await button("check").count(), 2);
    }
    for (const [variant, answer, path, offer] of [
      ["obw", 0, "live", true],
      ["obr2b", 2, "live", false],
      ["obw", 2, "later", true],
      ["obw", 0, "text", true],
      ["obw", 1, "join", true],
      ["obr2b", 2, "text", false],
      ["obr2b", 0, "later", true],
      ["obr2b", 1, "join", true],
    ]) {
      await page.goto(
        baseUrl +
          "?o=" +
          variant +
          "&lang=" +
          lang +
          "&text=150&theme=" +
          (answer === 0 ? "light" : "dark"),
      );
      await layout();
      const area = phone.locator("textarea");
      assert.equal(await area.inputValue(), "");
      assert.equal(
        await area.getAttribute("placeholder"),
        lang === "de"
          ? "z. B. 6 Eier, Milch, Brot"
          : "e.g. 6 eggs, milk, bread",
      );
      const filled = path !== "later";
      if (filled) {
        await area.fill("- 6 eggs, Milk; milk\n• Bread");
        assert.equal(await phone.locator(".draft-items span").count(), 3);
        await layout();
      }
      await click("go", "partner");
      await layout();
      await click("answer", answer);
      await layout();
      const share = async (signed, member = false) => {
        const source = step();
        await click("go", "share");
        if (!signed) {
          await phone.locator(".secondary[data-act=back]").click();
          assert.equal(step(), source);
          await click("go", "share");
          assert.equal(
            await phone.locator("h3").innerText(),
            lang === "de"
              ? "Zum Teilen brauchst du ein Konto"
              : "To share, create an account",
          );
          await layout();
          await click("sign", "share");
        }
        assert.equal(
          await phone.locator(".invitation").count(),
          member ? 0 : 1,
        );
        await layout();
      };
      if (path === "live") {
        await share(false);
        await click("handoff", "live");
      } else await click("handoff", path);
      if (path === "text") {
        assert.equal(step(), "text");
        await layout();
        assert.match(await phone.innerText(), /6 eggs/);
        await click("back");
        assert.equal(step(), "handoff");
        await click("handoff", "text");
        await click("go", "labor");
      }
      if (path === "join") {
        await layout();
        assert.equal(await phone.locator("input").count(), 0);
        await click("sign", "join");
        const input = phone.locator("input");
        await input.fill("123");
        await input.press("Enter");
        assert.equal(step(), "join");
        await input.fill("246810");
        await layout();
        await input.press("Enter");
      }
      assert.equal(step(), "labor");
      await layout();
      await page.waitForURL(
        (u) => u.searchParams.get("step") === (offer ? "pay" : "consent"),
        { timeout: 1800 },
      );
      if (offer) {
        const chat = await phone.locator(".conversation").innerText();
        if (path === "later") assert.match(chat, /sample list|Beispielliste/);
        else if (path === "join") {
          assert.doesNotMatch(chat, /6 eggs/);
          assert.match(chat, /sample list|Beispielliste/);
        } else assert.match(chat, /6 eggs/);
        await layout();
        await phone.locator(".close").click();
      }
      await layout();
      await consent(path === "text" ? "yes" : "no");
      assert.equal(
        await button("check").count(),
        path === "join" ? 2 : filled ? 3 : 0,
      );
      assert.equal(await phone.locator(".row s").count(), 0);
      if (path === "text") {
        await click("shareText");
        assert.match(await phone.locator(".list-share").innerText(), /6 eggs/);
        await phone.locator(".list-share .secondary").click();
        assert.equal(step(), "list");
        assert.equal(
          await button("shareText").getAttribute("aria-expanded"),
          "false",
        );
      }
      await share(path === "live" || path === "join", path === "join");
      await click("back");
      assert.equal(step(), "list");
      if (path === "join") {
        await click("switchList");
        assert.equal(await button("check").count(), 3);
        assert.match(await phone.innerText(), /6 eggs/);
      }
      if (path === "later") {
        await share(true);
        await click("back");
      }
      await layout();
      await click("go", "more");
      assert.equal(await button("go", "pay").count(), 1);
    }
    await page.goto(baseUrl + "?step=pay&billed=1&lang=" + lang);
    await click("plan", 2);
    await click("buy");
    assert.equal(
      await button("buy").innerText(),
      (await arb(lang)).premiumBuyAnyway,
    );
    await layout();
    await click("buy");
    await click("go", "list");
    await consent("no");
  }
  const press = async (a, v) =>
    button(a, v)
      .first()
      .evaluate((b) => b.click());
  for (const lang of ["en", "de"]) {
    const c = await arb(lang);
    for (const theme of ["light", "dark"])
      for (const size of [100, 150]) {
        for (const [code, amounts] of Object.entries(markets)) {
          await page.goto(
            `http://127.0.0.1:${server.address().port}/onboarding/ob/?o=obw&step=pay&lang=${lang}&store=${code}&theme=${theme}&text=${size}`,
          );
          assert.equal(
            await button("storefront", code).getAttribute("aria-pressed"),
            "true",
          );
          assert.equal(
            await button("plan", 0).getAttribute("aria-pressed"),
            "true",
          );
          assert.ok((await button("plan", 0).innerText()).includes(amounts[3]));
          const exampleLabel = /example price|Beispielpreis/i;
          assert.doesNotMatch(await phone.innerText(), exampleLabel);
          assert.equal(await phone.locator(".close").count(), 1);
          assert.equal(
            await phone
              .locator(
                ".renewal + [data-act=buy] + [data-value=list] + .recovery + .limits",
              )
              .count(),
            1,
          );
          for (const sel of [".renewal", ".limits", ".recovery p"])
            assert.ok(await phone.locator(sel).isVisible());
          for (const i of [0, 1, 2]) {
            await press("plan", i);
            const checkPrice = async (locator) => {
              const value = await locator.innerText();
              assert.ok(value.includes(amounts[i]), value);
              assert.doesNotMatch(value, exampleLabel);
            };
            await checkPrice(button("plan", i));
            assert.equal(
              await button("buy").innerText(),
              [c.premiumBuyYearly, c.premiumBuyMonthly, c.premiumBuyLifetime][
                i
              ].replace("{price}", amounts[i]),
            );
            if (i !== 2)
              assert.equal(
                await phone.locator(".renewal").innerText(),
                i
                  ? c.premiumMonthlyRenewal.replace("{price}", amounts[i])
                  : c.premiumRenewal,
              );
            await layout();
            await press("buy");
            await checkPrice(phone);
            await layout();
            await press("go", "list");
            await consent("no");
            await press("go", "more");
            await checkPrice(phone);
            await press("restore");
            await checkPrice(phone);
            await layout();
            await press("jump", "pay");
          }
          await press("restore");
          assert.ok((await phone.innerText()).includes(amounts[0]));
          await press("jump", "setup");
          assert.deepEqual(
            await button("shop").allTextContents(),
            presets[code],
          );
          await layout();
        }
      }
  }
  await press("jump", "pay");
  await press("storefront", "AU");
  await press("lang", "en");
  await page.reload();
  assert.equal(step(), "pay");
  assert.equal(new URL(page.url()).searchParams.get("store"), "AU");
  assert.ok((await phone.innerText()).includes("A$"));
  await page.goto(
    "http://127.0.0.1:" + server.address().port + "/onboarding/ob/?step=pay",
  );
  await press("lang", "de");
  assert.ok((await button("buy").innerText()).includes(prices[0]));
  await press("lang", "en");
  assert.ok((await button("buy").innerText()).includes(markets.US[0]));
  await page.setViewportSize({ width: 1280, height: 1100 });
  await click("option", 0);
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: output + "round.png" });
  assert.deepEqual(errors, []);
  await page.goto(
    `http://127.0.0.1:${server.address().port}/onboarding/ob-v4/?o=obw&step=preview`,
  );
  const preferences = await page.evaluate(() =>
    localStorage.getItem("snacklist.obw.preferences"),
  );
  await click("remember", "yes");
  assert.equal(
    await page.evaluate(() =>
      localStorage.getItem("snacklist.obw.preferences"),
    ),
    preferences,
  );
  await click("next");
  assert.equal(await phone.locator(".conversation").count(), 0);
  assert.match(await button("buy").innerText(), /\$24\.99/);
  await layout();
  await page.goto(
    `http://127.0.0.1:${server.address().port}/onboarding/ob-v5/?o=obw&step=pay`,
  );
  assert.equal(await phone.locator(".conversation").count(), 1);
  await layout();
  await page.goto(baseUrl.replace("/ob/", "/ob-v6/") + "?o=obw");
  assert.equal(await button("meal").count(), 2);
  await layout();
  console.log("PASS", checked, "layouts, 0 console or asset errors");
} finally {
  await browser?.close();
  server.close();
}
