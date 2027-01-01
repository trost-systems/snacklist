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
  const jump = (k) => click("jump", k);
  const saved = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("snacklist.obw.preferences")),
    );
  const prices = ["24,99 €", "3,99 €", "149,99 €"];
  const markets = {
    DE: [...prices, "2,08 €"],
    US: ["$24.99", "$3.99", "$149.99", "$2.08"],
    AU: ["A$39.99", "A$6.99", "A$229.99", "A$3.33"],
    GB: ["£21.99", "£3.99", "£129.99", "£1.83"],
  };
  const presets = {
    US: ["Trader Joe's", "Costco", "Kroger", "Walmart", "Target"],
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
    const prices = german ? markets.DE : markets.US;
    const c = await arb(lang);
    const note = german
      ? "Kein Konto nötig. Ohne Anmeldung bleibt deine Liste nur auf diesem Gerät. Käufe wiederherstellen geht mit deinem Apple- oder Google-Konto. Melde dich später an, um die Liste zu sichern. Alle Preise inkl. MwSt."
      : "No account needed. Without sign-in, your list stays only on this device. Restore purchases with your Apple or Google account, or sign in later to back up the list.";
    const renewal = german
      ? [
          "Verlängert sich jedes Jahr automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Jahres aktiv.",
          "3,99 € pro Monat. Verlängert sich jeden Monat automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Monats aktiv.",
          "Einmalzahlung. Keine Verlängerung.",
        ]
      : [
          "Renews automatically every year until you cancel. You can cancel at any time in your app store; Premium then stays active until the end of the paid year.",
          "$3.99 per month. Renews automatically every month until you cancel. You can cancel at any time in your app store; Premium then stays active until the end of the paid month.",
          "One-time payment. Does not renew.",
        ];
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
        german ? presets.DE : presets.US,
      );
      if (german) await press("shop", "Aldi");
      else await enter("Aldi");
      await enter("Market & Co");
      if (!dinner) {
        if (german) await press("shop", "Rossmann");
        else await enter("Rossmann");
      }
      await press("household", dinner ? 0 : 1);
      const sharing = phone.getByText(/live list|Live-Liste/);
      assert.equal(await sharing.count(), dinner ? 0 : 1);
      if (!dinner) {
        await press("partner");
        assert.match(
          await phone.locator(".partner").innerText(),
          /Alex.*[\s\S]*(Bread|Brot)/,
        );
        assert.equal(await saved(), null);
      }
      await layout();
      await press("next");
      assert.equal(step(), "labor");
      assert.match(
        await phone.innerText(),
        dinner ? /Aldi.*(Pasta|Nudeln)/ : /Rossmann.*(Toothpaste|Zahnpasta)/,
      );
      if (dinner) {
        assert.match(
          await phone.locator("s").innerText(),
          /Olive oil, Salt|Olivenöl, Salz/,
        );
        await press("showList");
      }
      await page.waitForURL(/step=preview/);
      const groups = phone.locator(".store-group");
      assert.deepEqual(
        await groups.locator("h4").allTextContents(),
        dinner ? ["Aldi", "Market & Co"] : ["Aldi", "Market & Co", "Rossmann"],
      );
      assert.equal(await groups.nth(1).locator(".row").count(), 0);
      assert.match(
        await groups.nth(1).innerText(),
        /Move to store|Zu einem Laden verschieben/,
      );
      assert.equal(await button("chooseStore").count(), dinner ? 2 : 3);
      assert.match(
        await groups.first().innerText(),
        /Move to store|Zu einem Laden verschieben/,
      );
      if (!dinner) {
        assert.match(await groups.first().innerText(), /Milk|Milch/);
        assert.match(await groups.last().innerText(), /Toothpaste|Zahnpasta/);
        assert.equal(await button("move").count(), 0);
        await click("chooseStore", 0);
        assert.match(
          await button("chooseStore", 0).innerText(),
          /Choose a store for Milk|Laden wählen für Milch/,
        );
        await layout();
        await click("move", "0:1");
        assert.match(await groups.nth(1).innerText(), /Milk|Milch/);
      }
      assert.equal(await button("remove").count(), dinner ? 2 : 3);
      if (dinner)
        assert.deepEqual(
          await button("remove").allTextContents(),
          german ? ["Nudeln×", "Tomaten×"] : ["Pasta×", "Tomatoes×"],
        );
      await enter("Rice");
      assert.equal(
        await phone.locator("[data-act=remember][aria-pressed=true]").count(),
        0,
      );
      assert.equal(await saved(), null);
      assert.match(
        await phone.locator(".remember").innerText(),
        /better suggestions next time|bessere Vorschläge beim nächsten Mal/,
      );
      assert.match(
        await phone.locator(".remember").innerText(),
        /either way|beiden Fällen/,
      );
      const before = await button("remove").allTextContents();
      await press("remember", dinner ? "yes" : "no");
      assert.deepEqual(await button("remove").allTextContents(), before);
      assert.deepEqual(
        await saved(),
        dinner
          ? {
              stores: ["Aldi", "Market & Co"],
              household: "0",
              starterMeal: "tomatoPasta",
            }
          : null,
      );
      await layout();
      await press("next");
      assert.equal(step(), "pay");
      assert.equal(
        await button("plan", 0).getAttribute("aria-pressed"),
        "true",
      );
      if (dinner) {
        assert.match(await phone.locator(".added").innerText(), /Feta/);
        assert.doesNotMatch(
          await phone.locator(".added").innerText(),
          /Pasta|Nudeln/,
        );
      }
      assert.equal(await phone.locator(".recovery button").count(), 2);
      assert.match(
        await phone.locator(".conversation").innerText(),
        dinner ? /Pasta|Nudeln/ : /Kiwi/,
      );
      assert.match(
        await phone.locator(".free-note").innerText(),
        /No account needed.*no subscription|kein Konto.*kein Abo/s,
      );
      assert.equal(await phone.locator(".recovery p").innerHTML(), note);
      assert.match(
        await phone.innerText(),
        /Sign in to Snacklist|Melde dich bei Snacklist an/,
      );
      assert.match(await phone.innerText(), /Claude/);
      assert.match(
        await phone.locator(".limits").innerText(),
        /1[.,]000.*00:00 UTC.*20.*60.*50/s,
      );
      assert.ok((await button("plan", 0).innerText()).includes(prices[3]));
      for (const i of [2, 1, 0]) {
        await press("plan", i);
        assert.ok((await button("plan", i).innerText()).includes(prices[i]));
        assert.equal(
          await button("buy").innerText(),
          [c.premiumBuyYearly, c.premiumBuyMonthly, c.premiumBuyLifetime][
            i
          ].replace("{price}", prices[i]),
        );
        assert.equal(
          await phone.locator(".renewal:has(+ [data-act=buy])").textContent(),
          renewal[i],
        );
      }
      await layout();
      if (!dinner) {
        await press("go", "list");
        assert.match(await phone.innerText(), /Kiwi/);
        assert.match(await phone.innerText(), /live list|Live-Liste/);
        assert.match(await groups.nth(1).innerText(), /Milk|Milch/);
        assert.equal(await button("move").count(), 0);
        await click("chooseStore", 0);
        assert.match(
          await button("chooseStore", 0).innerText(),
          /Choose a store for Milk|Laden wählen für Milch/,
        );
        await layout();
        await click("move", "0:2");
        assert.match(await groups.last().innerText(), /Milk|Milch/);
        await layout();
        await press("go", "more");
        assert.equal(await phone.locator(".upgrade button").count(), 1);
        assert.equal(await button("restore").count(), 1);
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
      assert.ok((await phone.innerText()).includes(prices[dinner ? 0 : 1]));
      await layout();
      await press("go", "list");
      assert.match(await phone.innerText(), /Rice/);
      await layout();
      await press("go", "more");
      assert.equal(await button("manage").count(), 1);
      assert.match(await phone.innerText(), /Renews on|Verlängert sich am/);
      assert.doesNotMatch(await phone.innerText(), /149|Lifetime|Upgrade/);
      assert.ok((await phone.innerText()).includes(prices[dinner ? 0 : 1]));
      if (dinner) {
        await press("clear");
        assert.equal(await saved(), null);
        await press("go", "list");
        assert.equal(await button("check").count(), 3);
        assert.match(await phone.innerText(), /Rice/);
        await press("go", "more");
      }
      await press("manage");
      await layout();
      await press("restore");
      assert.equal(await button("manage").count(), 1);
    }
    await press("option", 6);
    await press("jump", "preview");
    await enter(german ? "Gurke" : "Cucumber");
    await press("next");
    assert.doesNotMatch(
      await phone.locator(".added").innerText(),
      /Gurke|Cucumber/,
    );
    assert.match(
      await phone.locator(".added").innerText(),
      /Radishes|Radieschen/,
    );
    await press("sign", "list");
    assert.equal(step(), "list");
    assert.equal(await button("check").count(), 3);
    assert.match(await phone.innerText(), /backed up|gesichert/);
    assert.doesNotMatch(await phone.innerText(), /Radishes|Radieschen/);
    assert.equal(await saved(), null);
    await layout();
    await press("go", "more");
    assert.equal(await button("manage").count(), 0);
    await press("jump", "list");
    await press("sign", "list");
    assert.match(await phone.innerText(), /backed up|gesichert/);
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
    "meal:0 subtract:oil subtract:salt next shop:Kroger household:0 next next go:list",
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
      await click("remember", "yes");
      assert.deepEqual(await saved(), { stores: ["Aldi"] });
      await click("next");
      await click("plan", 2);
      assert.ok((await button("buy").innerText()).includes("$149.99"));
      await click("buy");
      await click("sign", "list");
      await click("go", "more");
      assert.match(await phone.innerText(), /Setup saved/);
      assert.equal(await button("manage").count(), 0);
      await click("clear");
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
      assert((await button("buy").innerText()).includes(prices[plan]));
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
  for (const lang of ["en", "de"]) {
    await page.goto(
      `http://127.0.0.1:${server.address().port}/onboarding/ob/?o=obw&step=pay&billed=1&text=150&lang=${lang}`,
    );
    const c = await arb(lang);
    await click("plan", 2);
    await click("buy");
    assert.equal(step(), "pay");
    assert.equal(await button("buy").innerText(), c.premiumBuyAnyway);
    assert.ok(
      (await phone.textContent()).includes(
        c.premiumLifetimeWhileYearlySubscriber.replace(/[\[\]]/g, ""),
      ),
    );
    await layout();
    await click("cancel");
    await click("buy");
    await click("buy");
    assert.equal(step(), "success");
    assert.ok(
      (await phone.innerText()).includes(
        lang === "de" ? prices[2] : markets.US[2],
      ),
    );
    await click("go", "list");
    await click("go", "more");
    assert.equal(await button("manage").count(), 1);
    assert.ok(
      (await phone.innerText()).includes(
        lang === "de" ? prices[2] : markets.US[2],
      ),
    );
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
  assert.equal(await button("move").count(), 0);
  assert.equal(await button("remove").count(), 3);
  await phone.locator("form input").fill("Rice");
  await phone.locator("form input").press("Enter");
  await click("back");
  assert.equal(step(), "setup");
  await click("shop", "Kroger");
  await click("next");
  await page.waitForURL(/step=preview/);
  assert.match(await phone.innerText(), /Rice/);
  assert.equal(await button("move").count(), 0);
  assert.equal(await button("remove").count(), 4);
  await shot("obw-preview");
  await click("back");
  await click("shop", "Target");
  await click("next");
  await page.waitForURL(/step=preview/);
  assert.equal(await button("move").count(), 0);
  await click("chooseStore", 0);
  await layout();
  await click("move", "0:1");
  await click("back");
  await click("shop", "Costco");
  await click("next");
  await page.waitForURL(/step=preview/);
  await click("chooseStore", 0);
  assert.equal(
    await button("move", "0:1").getAttribute("aria-pressed"),
    "true",
  );
  assert.deepEqual((await button("remove").allTextContents()).sort(), [
    "Olive oil×",
    "Pasta×",
    "Rice×",
    "Tomatoes×",
  ]);
  assert.equal(await saved(), null);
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
          assert.equal(await button("go", "list").count(), 1);
          assert.equal(
            await phone
              .locator(
                ".renewal + [data-act=buy] + [data-value=list] + .free-note + .recovery + .limits",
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
  await click("option", 6);
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: output + "round.png" });
  assert.deepEqual(errors, []);
  await page.goto(
    `http://127.0.0.1:${server.address().port}/onboarding/ob-v4/?o=obw&step=preview`,
  );
  const preferences = await saved();
  await click("remember", "yes");
  assert.deepEqual(await saved(), preferences);
  await click("next");
  assert.equal(await phone.locator(".conversation").count(), 0);
  assert.match(await button("buy").innerText(), /\$24\.99/);
  await layout();
  console.log("PASS", checked, "layouts, 0 console or asset errors");
} finally {
  await browser?.close();
  server.close();
}
