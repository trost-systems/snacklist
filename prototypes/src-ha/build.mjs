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
const type = read("../../app/lib/design/market_type.g.dart", "utf8");
for (const [, name, family, size, weight, line] of type.matchAll(
  /static const (\w+) = TextStyle\(\s+fontFamily: HlFont\.(\w+),\s+fontSize: ([\d.]+),\s+fontWeight: FontWeight.w(\d+),\s+height: ([\d.]+)/g,
)) {
  css +=
    "\n.cp{--type-" +
    name +
    ":" +
    weight +
    " calc(" +
    size +
    "px * var(--ts))/" +
    line +
    " var(--mk-font-" +
    family +
    ");}";
}
const navigation = read("../../app/lib/design/market_navigation.dart", "utf8");
const [, tabWidth] = navigation.match(/desired = math.max<double>\(\s+(\d+),/);
css += "\n.cp{--cp-tab-width:" + tabWidth + "px;}";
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
    "startGo startLogIn marketLastDrop marketRemember analyticsConsentTitle analyticsConsentBody analyticsConsentPrivacyLink analyticsAccept analyticsDecline onboardingProgress flatFirst marketNameStores listMain marketLocalDraft marketLocalInfo marketStarterOil marketStarterMilk marketStarterSalt marketStarterPaste needListTitle addFieldHint marketStartEmpty joinWithCode onboardingSkip onboardingNext flatNameTitle nameBody listNameLabel storesStepTitle onboardingStoresHint accountStepTitle marketAccountSave signUp signInWithGoogle hintInviteTitle later onboardingExitTitle onboardingExitBody onboardingExitStay onboardingExitDiscard done tabList tabMore listEdit account settingsTitle language settingsPush marketPersonalSettings noStore listsTitle flatListInfo listRenameTitle switcherInvite storesTitle"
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

for (const page of ["cp", "confirm"]) {
  mkdirSync(`../display/${page}`, { recursive: true });
  copy("../index.html", `../display/${page}/index.html`);
}
for (const [alias, target] of Object.entries({
  round: "onboarding/t",
  ha: "heard/ha",
  heard: "heard/ha",
  cp: "display/cp",
  display: "display/cp",
})) {
  mkdirSync("../" + alias, { recursive: true });
  write(
    "../" + alias + "/index.html",
    `<!doctype html><meta charset="utf-8"><script>location.replace("/${target}/"+location.search+location.hash)</script><a href="/${target}/">Open round</a>`,
  );
}
