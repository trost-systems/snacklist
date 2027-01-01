import { chdir } from "node:process";
import { fileURLToPath } from "node:url";
import { ROUNDS } from "./rounds.mjs";
chdir(fileURLToPath(new URL(".", import.meta.url)));
import {
  readFileSync as read,
  writeFileSync as write,
  copyFileSync as copy,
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
mkdirSync("../assets", { recursive: true });
mkdirSync("../onboarding/ob", { recursive: true });
const files =
  "pickle sprig-full dinner bag milk bread eggs banana paste salt oil pasta tomatoes basil cheese".split(
    " ",
  );
for (const file of files)
  copy(
    "../../app/assets/market/" + file + ".png",
    "../synced/" + file + ".png",
  );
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
    "flatShare jh2InviteSheetCreate flatFirst tripItemName inviteTitle listMain marketNameStores marketLocalDraft marketLocalInfo marketStartEmpty joinWithCode addFieldHint onboardingNext done premiumBuyYearly premiumBuyMonthly premiumBuyLifetime premiumBuyAnyway premiumRenewal premiumMonthlyRenewal premiumLifetimeWhileYearlySubscriber premiumBillingTitle cancel"
      .split(" ")
      .map((k) => [k, arb[k]]),
  );
}
const source = (file) => read(file, "utf8");
write(
  "../assets/ob.css",
  [
    source("../synced/tokens.css"),
    css,
    source("base.css"),
    source("style.css"),
  ].join("\n"),
);
write(
  "../assets/ob.js",
  [
    "const copy=" + JSON.stringify(strings) + ";",
    "const cents=" + JSON.stringify(prices) + ";",
    source("phone.js"),
    source("winner.js"),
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
<link rel="stylesheet" href="${prefix}assets/ob.css">
<body>${body}</body></html>`;
}
write(
  "../onboarding/ob/index.html",
  document(
    "Round OB",
    "../../",
    '<main></main><script type="module" src="../../assets/ob.js"></script>',
  ),
);
const pr = "https://github.com/trost-systems/snacklist/pull/";
ROUNDS.unshift(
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
<ol class="overview-list">${ROUNDS.map(({ href, code, title, question, date }) => `<li><a class="overview-card" href="${href}"><span class="overview-code">${code}</span><span class="overview-meta"><b class="overview-title">${title}</b><span class="overview-date">${date || ""}</span></span>${question ? `<span class="overview-q">${question}</span>` : ""}<span class="overview-go">${href.startsWith(".") ? "Open this round" : "View pull request"} →</span></a></li>`).join("\n")}</ol></main>`,
  ),
);
