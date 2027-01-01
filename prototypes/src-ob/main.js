const root = document.documentElement,
  main = document.querySelector("main");
const params = new URLSearchParams(location.search);
const stillFrames = params.get("anim") === "0";
root.dataset.animation = stillFrames ? "still" : "loop";
const options = ["obw", "obr2b"];
let o = params.get("o") === "obr2b" ? 1 : 0;
let de = params.get("lang") === "de",
  dark = params.get("theme") !== "light",
  big = params.get("text") === "150";
const t = (en, ger) => (de ? ger : en);
// Only persist an explicit choice. Unpinned links follow language changes.
let pinnedStore = Object.hasOwn(storePrices, params.get("store"))
  ? params.get("store")
  : null;
const storefront = () => pinnedStore ?? t("US", "DE");
const steps = {
  paste: ["Paste", "Einfügen"],
  partner: ["Who shops?", "Wer kauft ein?"],
  handoff: ["Handoff", "Übergabe"],
  join: ["Join", "Beitreten"],
  share: ["Share list", "Liste teilen"],
  labor: ["Labor", "Aufbau"],
  pay: ["Paywall", "Preise"],
  success: ["Payment success", "Kauf bestätigt"],
  consent: ["Consent", "Einwilligung"],
  list: ["List", "Liste"],
  setup: ["Stores", "Läden"],
  more: ["More", "Mehr"],
};
let s, step, historySteps, timer;
function reset() {
  s = {
    items: [],
    stores: [],
    plan: 0,
    paid: null,
    billed: params.get("billed") === "1",
    signed: false,
  };
  historySteps = [];
  step = "paste";
}
function jump(key) {
  reset();
  if (!["partner", "handoff", "join", "paste"].includes(key)) {
    s.partner = 0;
    s.raw = "Milk, Eggs";
    s.items = parse(s.raw);
  }
  if (key === "success") s.paid = 0;
  if (["list", "more", "setup"].includes(key)) finish();
  if (key === "setup") step = "list";
  if (key === "share" || key === "join") step = "handoff";
  go(key);
}
function finish() {
  delete s.partner;
  delete s.raw;
  delete s.handoff;
  historySteps = [];
  s.finished = true;
}
function go(key) {
  historySteps.push(step);
  step = key;
  if (key === "partner") s.items = parse(s.raw ?? "");
  if (key === "pay") s.plan = 0;
  if (key === "labor") {
    s.deadline = performance.now() + 1200;
    if (s.handoff === "join") {
      // Joining never adds a private draft to someone else's list.
      if (s.items.length) s.otherList = { items: s.items };
      s.items = ["bread", "milk"];
      s.title = t("Shared list", "Gemeinsame Liste");
    } else {
      s.items = parse(s.raw ?? "");
      s.share = s.handoff === "text";
    }
  }
  s.notice = "";
  render();
}
function pills(label, action, entries, current) {
  return `<div class="ak-pills"><span class="ak-pills-label">${label}</span>${entries.map(([key, name]) => `<button data-act="${action}" data-value="${key}" aria-pressed="${key === current}" class="${key === current ? "on" : ""}">${name}</button>`).join("")}</div>`;
}
function render(keep = false) {
  clearTimeout(timer);
  const top = keep ? main.querySelector(".scroll")?.scrollTop : 0;
  root.lang = t("en", "de");
  root.dataset.theme = dark ? "dark" : "light";
  const names = ["OB-R2", "OB-R2B"];
  const url = new URL(location.href);
  url.search = new URLSearchParams({
    o: options[o],
    lang: root.lang,
    theme: root.dataset.theme,
    text: big ? 150 : 100,
    step,
    ...(stillFrames ? { anim: "0" } : {}),
    ...(pinnedStore ? { store: pinnedStore } : {}),
    ...(s.billed ? { billed: "1" } : {}),
  });
  history.replaceState(null, "", url);
  main.innerHTML = `<header class="ak-hero"><p class="ak-kicker"><a href="../../">← ${t("Prototype rounds", "Prototyprunden")}</a> / Snacklist · OB-R2 / OB-R2B</p>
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
 ${pills(
   t("Storefront", "Store-Region"),
   "storefront",
   Object.keys(storePrices).map((code) => [code, code]),
   storefront(),
 )}</section>
 <div class="stage"><aside><div class="options">${names.map((name, i) => `<button data-act="option" data-value="${i}" aria-pressed="${i === o}"><strong>${name}</strong></button>`).join("")}</div>
 <div class="panel">${pills(
   t("Jump to", "Direkt zu"),
   "jump",
   Object.entries(steps).map(([k, label]) => [k, t(...label)]),
   step,
 )}
 <p class="muted">${t("Jumping loads a sample. All purchases, sign-ins and sharing are simulated. Use mock data only.", "Sprünge laden Beispieldaten. Käufe, Anmeldung und Teilen sind simuliert. Bitte nur Testdaten verwenden.")}</p></div>
 </aside>${phone()}</div>${notes()}`;
  main.querySelector(".scroll").scrollTop = top || 0;
  if (step === "labor") {
    timer = setTimeout(
      () => {
        const offer = o === 0 || s.partner === 0 || s.partner === 1;
        if (!offer) finish();
        go(offer ? "pay" : "list");
      },
      Math.max(0, s.deadline - performance.now()),
    );
  }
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
main.onchange = (e) => {
  if (e.target.name === "analytics")
    main.querySelector("[data-act=consent]").disabled = false;
};
main.oninput = (e) => {
  if (e.target.matches("textarea")) {
    s.raw = e.target.value;
    main.querySelector(".draft-preview").innerHTML = preview(parse(s.raw));
  }
};
main.onsubmit = (e) => {
  e.preventDefault();
  handle(e.target.dataset.action, e.target.elements.field.value.trim());
};
reset();
const initial = params.get("step");
if (Object.hasOwn(steps, initial)) jump(initial);
else render();
