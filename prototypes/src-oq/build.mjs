import { chdir } from "node:process";
import { fileURLToPath } from "node:url";
import { ROUNDS } from "../src-od/rounds.mjs";
chdir(fileURLToPath(new URL(".", import.meta.url)));
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
} from "node:fs";
// Generate Market Pickle directly from Flutter, alongside the rounds' shared spacing and fonts.
const dart = read("../../app/lib/design/market.g.dart", "utf8");
let css =
  ":root{" +
  [...dart.matchAll(/static const double (\w+) = (\d+);/g)]
    .map(
      ([, k, v]) =>
        "--mk-" + (k === "detail" ? "detail-size" : k) + ":" + v + "px;",
    )
    .join("") +
  "}";
for (const [i, palette] of dart
  .split("    'Pickle',")[1]
  .split("MarketColors(")
  .slice(1, 3)
  .entries()) {
  css +=
    "\n" +
    (i ? "html[data-theme=dark]" : ":root") +
    "{" +
    [...palette.split("\n    ),")[0].matchAll(/(\w+): Color\(0xff(\w+)\)/g)]
      .map(
        ([, k, v]) =>
          "--mk-" +
          k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()) +
          ":#" +
          v +
          ";",
      )
      .join("") +
    "}";
}
if (!css.includes("--mk-action:") || !css.includes("--mk-paper:"))
  throw Error("Market palette missing");
if (!read("../synced/tokens.css").equals(read("../../site/public/tokens.css")))
  throw Error("Stale design tokens");
mkdirSync("../assets", { recursive: true });
mkdirSync("../onboarding/oq", { recursive: true });
const files =
  "pickle sprig-full dinner bag milk bread eggs banana paste salt oil pasta tomatoes basil cheese".split(
    " ",
  );
for (const file of files)
  if (
    !read("../../app/assets/market/" + file + ".png").equals(
      read("../synced/" + file + ".png"),
    )
  )
    throw Error("Stale " + file);
const store = JSON.parse(read("../../app/ios/Snacklist.storekit"));
if (store.settings._storefront !== "DEU") throw Error("Expected German store");
const products = [
  ...store.products,
  ...store.subscriptionGroups.flatMap((g) => g.subscriptions),
];
const prices = ["yearly", "monthly", "lifetime"].map((plan) => {
  const product = products.find(
    (p) => p.productID === "com.snacklist.app." + plan,
  );
  if (!/^\d+\.\d{2}$/.test(product?.displayPrice))
    throw Error("Missing price for " + plan);
  return Number(product.displayPrice.replace(".", ""));
});
const strings = {};
for (const lang of ["en", "de"]) {
  const arb = JSON.parse(read("../../app/l10n/app_" + lang + ".arb"));
  strings[lang] = Object.fromEntries(
    Object.entries(arb).filter(([key]) =>
      /^(r2|heardAbout|premiumBuy|premiumTitle|premiumBenefitAi|premiumDemoDescription|close$|skipStores$|onboardingNext$|listMain$|joinWithCode$|tripItemName$|cancel$)/.test(
        key,
      ),
    ),
  );
}
const stores = JSON.parse(read("../../supabase/retailers/retailers.json"))
  .entries.filter((x) => x.country === "DE")
  .map(({ name, apps, aliases }) => ({
    name,
    aliases,
    url:
      apps[0]?.universalLink ||
      (apps[0]?.ios && "https://apps.apple.com/de/app/id" + apps[0].ios),
  }));
for (const [name, id] of Object.entries({
  "Trader Joe's": null,
  Costco: 535509415,
  "Whole Foods":
    "https://play.google.com/store/apps/details?id=com.wholefoods.wholefoodsmarket",
  Kroger: 403901186,
  Walmart: 338137227,
  Target: 297430070,
  Aldi: 429396645,
})) {
  stores.push({
    name,
    us: true,
    url: typeof id === "number" ? "https://apps.apple.com/us/app/id" + id : id,
  });
}
const source = (file) => read(file, "utf8");
write(
  "../assets/oq.css",
  [
    source("../synced/tokens.css"),
    css,
    source("../src-od/base.css"),
    source("../src-od/style.css"),
    source("../src-or/style.css"),
    source("../src-op/style.css"),
    source("style.css"),
  ].join("\n"),
);
write(
  "../assets/oq.js",
  [
    "const copy=" + JSON.stringify(strings) + ";",
    "const cents=" + JSON.stringify(prices) + ";",
    "const od=(()=>{const o=2;" +
      source("../src-od/phone.js") +
      ";return {phone,screen,reminder,setupWheels,btn,primary,art,title,esc,rows,parse,toggle,when,marketIcon}})();",
    "const baseline=(()=>{const o=2,inline=()=>true;" +
      source("../src-or/phone.js") +
      ";return {phone,suggest,groceries,price}})();",
    "const stores=" + JSON.stringify(stores) + ";",
    "const op=(()=>{const o=2;" +
      source("../src-op/phone.js") +
      source("../src-op/pay.js") +
      ";return {phone,progress,animate,content,choose,results,composer,burst,group,signup,buy}})();",
    source("phone.js"),
    source("pay.js"),
    "const metrics=" + source("metrics.json") + ";",
    source("notes.js"),
    source("main.js"),
  ].join("\n"),
);
function document(title, prefix, body) {
  return `<!doctype html>
<html lang="en" data-theme="dark">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Snacklist · ${title}</title>
<link rel="icon" href="${prefix}synced/bag.png">
<link rel="stylesheet" href="${prefix}assets/${prefix === "./" ? "od" : "oq"}.css">
<body>${body}</body></html>`;
}
write(
  "../onboarding/oq/index.html",
  document(
    "Refined OP2 onboarding",
    "../../",
    '<main></main><script type="module" src="../../assets/oq.js"></script>',
  ),
);
const pr = "https://github.com/trost-systems/snacklist/pull/";
ROUNDS.unshift(
  {
    href: "/onboarding/oq/",
    code: "OQ1–OQ3",
    title: "Refined OP2 onboarding",
    date: "2 January 2027",
    question: "Which plan picker and next steps feel easiest to use?",
  },
  {
    href: "/onboarding/op/",
    code: "OP1–OP5",
    title: "Onboarding Paywall & Flow",
    date: "2 January 2027",
    question:
      "Which offer makes live sharing clear while keeping the free list easy to reach?",
  },
  {
    href: "/onboarding/or/",
    code: "OR1–OR5",
    title: "Onboarding Refined",
    date: "2 January 2027",
    question:
      "When should we invite someone, and which Premium plans are easiest to compare?",
  },
  {
    href: "/onboarding/od/",
    code: "OD1–OD5",
    title: "Onboarding Direct",
    date: "2 January 2027",
    question: "How quickly can people start a list and see Premium clearly?",
  },
  {
    href: "./onboarding/ob/",
    code: "OB-R2 + OB-R2B",
    title: "Onboarding & Premium without an account",
    question: "How can each step help build a useful list?",
  },
  {
    href: pr + 1045,
    code: "PP1–PP5",
    title: "Premium purchase and management",
  },
  { href: pr + 1034, code: "CP1–CP5", title: "Display customizations" },
);
write(
  "../index.html",
  document(
    "Prototype rounds",
    "./",
    `<main class="overview"><header class="overview-hero"><p class="overview-kicker">Snacklist</p><h1>Prototype rounds</h1><p class="overview-lede">Newest first. Earlier rounds open on GitHub.</p></header>
<ol class="overview-list">${ROUNDS.map(({ href, code, title, question, date }) => `<li><a class="overview-card" href="${href}"><span class="overview-code">${code}</span><span class="overview-meta"><b class="overview-title">${title}</b><span class="overview-date">${date || ""}</span></span>${question ? `<span class="overview-q">${question}</span>` : ""}<span class="overview-go">${!href.startsWith("http") ? "Open this round" : "View pull request"} →</span></a></li>`).join("\n")}</ol></main>`,
  ),
);
