import { build } from "vite";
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
write("market.css", css);
for (const name of [
  "last-drop",
  "sprig-full",
  "milk",
  "bread",
  "eggs",
  "banana",
  "paste",
  "salt",
  "oil",
])
  copy(
    "../../app/assets/market/" + name + ".png",
    "../synced/" + name + ".png",
  );
const strings = {};
for (const lang of ["en", "de"]) {
  const arb = JSON.parse(read("../../app/l10n/app_" + lang + ".arb"));
  strings[lang] = Object.fromEntries(
    "startGo startLogIn marketLastDrop marketRemember analyticsConsentTitle analyticsConsentBody analyticsConsentPrivacyLink analyticsAccept analyticsDecline onboardingProgress flatFirst marketNameStores listMain marketLocalDraft marketLocalInfo marketStarterOil marketStarterMilk marketStarterSalt marketStarterPaste needListTitle addFieldHint marketStartEmpty joinWithCode onboardingSkip onboardingNext flatNameTitle nameBody listNameLabel storesStepTitle onboardingStoresHint accountStepTitle marketAccountSave signUp signInWithGoogle hintInviteTitle later onboardingExitTitle onboardingExitBody onboardingExitStay onboardingExitDiscard done"
      .split(" ")
      .map((k) => [k, arb[k]]),
  );
}
write("copy.json", JSON.stringify(strings, null, 2));
await build({
  build: {
    outDir: "..",
    emptyOutDir: false,
    rollupOptions: {
      output: {
        entryFileNames: "assets/ha.js",
        assetFileNames: "assets/ha.[ext]",
      },
    },
  },
});
mkdirSync("../heard/ha", { recursive: true });
copy("../index.html", "../heard/ha/index.html");
