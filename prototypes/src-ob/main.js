const root = document.documentElement,
  main = document.querySelector("main");
const params = new URLSearchParams(location.search);
const options = ["today", "ob1", "ob2", "ob3", "ob4", "ob5", "obw"];
const winner = () => options[o] === "obw";
let o = options.includes(params.get("o"))
  ? options.indexOf(params.get("o"))
  : 6;
let de = params.get("lang") === "de",
  dark = params.get("theme") !== "light",
  big = params.get("text") === "150";
const t = (en, ger) => (de ? ger : en);
// Only persist an explicit choice. Unpinned links follow language changes.
let pinnedStore = Object.hasOwn(storePrices, params.get("store"))
  ? params.get("store")
  : null;
const storefront = () => pinnedStore ?? t("US", "DE");
const flows = [
  "today account invite pay list",
  "entry item staples store home labor consent bridge pay list",
  "entry meal subtract labor store home consent bridge pay list",
  "entry partner shared labor consent handoff bridge pay list",
  "entry stores pack labor friction home consent bridge pay list",
  "entry paste review labor home consent bridge pay list",
  "entry ingredients setup labor preview pay list",
].map((path) => path.split(" "));
let s, step, historySteps, timer;
function reset() {
  s = {
    items: [],
    stores: [],
    home: [],
    answers: {},
    plan: 0,
    paid: null,
    billed: winner() && params.get("billed") === "1",
    signed: false,
    dismiss: false,
    phase: 0,
  };
  historySteps = [];
  step = flows[o][0];
}
const jumpKeys = () => [
  ...flows[o],
  ...(winner() ? ["success"] : []),
  "more",
  "join",
];
function jump(key) {
  reset();
  const path = flows[o],
    index = key === "more" ? path.length : path.indexOf(key);
  if (index > 0) {
    if (index > 1 || !o) s.items = sample();
    if (o === 2 && index >= 2) {
      s.meal = 0;
      s.home = index > 2 ? ["oil", "salt"] : [];
      s.items = recipe().filter((x) => !s.home.includes(x));
    }
    if (o === 4 && index > 1) s.stores = [0, 1];
    if ([1, 2].includes(o) && index > path.indexOf("store")) s.stores = [0];
    if (!o && index > 1) s.signed = true;
    historySteps = path.slice(0, index);
  }
  if (key === "join") historySteps = [step];
  if (winner()) {
    s.stores = index > 2 ? ["Aldi"] : [];
    if (key === "success") s.paid = 0;
    if (key === "pay") historySteps = ["preview"];
  }
  step = key;
  if (winner() && step === "labor") prepareSetup();
  render();
}
function go(key) {
  historySteps.push(step);
  step = key;
  if (key === "labor") {
    s.phase = 0;
    if (winner()) prepareSetup();
  }
  s.notice = "";
  render();
}
function next() {
  go(flows[o][flows[o].indexOf(step) + 1]);
}
function pills(label, action, entries, current) {
  return `<div class="ak-pills"><span class="ak-pills-label">${label}</span>${entries.map(([key, name]) => `<button data-act="${action}" data-value="${key}" aria-pressed="${key === current}" class="${key === current ? "on" : ""}">${name}</button>`).join("")}</div>`;
}
function render(keep = false) {
  clearTimeout(timer);
  const top = keep ? main.querySelector(".scroll")?.scrollTop : 0;
  root.lang = t("en", "de");
  root.dataset.theme = dark ? "dark" : "light";
  const names = t(
    [
      "Today",
      "One real item",
      "Dinner subtraction",
      "The handoff",
      "Pack the stops",
      "Bring your own list",
    ],
    [
      "Heute",
      "Ein echter Artikel",
      "Abendessen minus Vorräte",
      "Die Übergabe",
      "Einkauf nach Stationen",
      "Eigene Liste mitbringen",
    ],
  );
  names.push("OB-W (Winner)");
  const labels = t(
    "Today|Entry|First item|Staples|Store|Household|Meal|At home|Who shops?|Shared items|Stores|First stop|Friction|Paste|Review|Labor|Consent|Handoff|Premium|Paywall|List prompt|More menu|Join by code|Account|Invite|Items|Stores & household|Preview|Payment success",
    "Heute|Start|Erster Artikel|Vorräte|Laden|Haushalt|Gericht|Schon da|Wer kauft ein?|Gemeinsame Artikel|Läden|Erster Laden|Hürden|Einfügen|Prüfen|Aufbau|Einwilligung|Übergabe|Premium|Preise|Listenhinweis|Mehr|Code eingeben|Konto|Einladen|Artikel|Läden & Haushalt|Vorschau|Kauf bestätigt",
  ).split("|");
  const keys =
    "today entry item staples store home meal subtract partner shared stores pack friction paste review labor consent handoff bridge pay list more join account invite ingredients setup preview success".split(
      " ",
    );
  const url = new URL(location.href);
  url.search = new URLSearchParams({
    o: options[o],
    lang: root.lang,
    theme: root.dataset.theme,
    text: big ? 150 : 100,
    step,
    ...(pinnedStore ? { store: pinnedStore } : {}),
    ...(s.billed ? { billed: "1" } : {}),
  });
  history.replaceState(null, "", url);
  main.innerHTML = `<header class="ak-hero"><p class="ak-kicker"><a href="../../">← ${t("Prototype rounds", "Prototyprunden")}</a> / Snacklist · OB1–OB5 + OB-W</p>
 <h1>${t("A first list worth keeping", "Eine erste Liste, die bleibt")}</h1>
 <p class="ak-q">${t("Which choices make the first shop easier, and when should we offer Premium without an account?", "Welche Entscheidungen erleichtern den ersten Einkauf und wann bieten wir Premium ohne Konto an?")}</p></header>
 <section class="ak-controls">${pills(
   t("Language", "Sprache"),
   "lang",
   [
     ["en", "EN"],
     ["de", "DE"],
   ],
   root.lang,
 )}
 ${pills(
   t("Theme", "Design"),
   "theme",
   [
     ["dark", t("Dark", "Dunkel")],
     ["light", t("Light", "Hell")],
   ],
   root.dataset.theme,
 )}
 ${pills(
   t("Text size", "Textgröße"),
   "size",
   [
     ["100", "100%"],
     ["150", t("Largest", "Maximal") + " · 150%"],
   ],
   big ? "150" : "100",
 )}
 ${
   winner()
     ? pills(
         t("Storefront", "Store-Region"),
         "storefront",
         Object.keys(storePrices).map((code) => [code, code]),
         storefront(),
       )
     : ""
 }</section>
 <div class="stage"><aside><div class="options">${names.map((name, i) => `<button data-act="option" data-value="${i}" aria-pressed="${i === o}">${i === 6 ? "" : `<b>${i ? "OB" + i : "●"}</b>`}<strong>${name}</strong>${i === 6 ? "<small>" + t("Recommended", "Empfohlen") + "</small>" : ""}</button>`).join("")}</div>
 <div class="panel">${pills(
   t("Jump to", "Direkt zu"),
   "jump",
   jumpKeys().map((k) => [k, labels[keys.indexOf(k)]]),
   step,
 )}
 <p class="muted">${t("Jumping loads a sample. All purchases, sign-ins and sharing are simulated. Use mock data only.", "Sprünge laden Beispieldaten. Käufe, Anmeldung und Teilen sind simuliert. Bitte nur Testdaten verwenden.")}</p></div>
 </aside>${phone()}</div>${notes()}`;
  main.querySelector(".scroll").scrollTop = top || 0;
  if (winner() && step === "labor") return runSetup();
  if (step === "labor" && s.phase < tasks().length)
    timer = setTimeout(() => {
      s.phase++;
      render(true);
    }, 600);
}
main.onclick = (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const { act, value } = b.dataset;
  switch (act) {
    case "option":
      o = +value;
      reset();
      break;
    case "jump":
      return jump(value);
    case "storefront":
      pinnedStore = value;
      break;
    case "lang":
      de = value === "de";
      break;
    case "theme":
      dark = value === "dark";
      break;
    case "size":
      big = value === "150";
      break;
    default:
      return handle(act, value);
  }
  render();
};
main.oninput = (e) => {
  if (e.target.matches("textarea")) s.raw = e.target.value;
};
main.onsubmit = (e) => {
  e.preventDefault();
  handle(e.target.dataset.action, e.target.elements.field.value.trim());
};
reset();
const initial = params.get("step");
if (jumpKeys().includes(initial)) jump(initial);
else render();
