const root = document.documentElement,
  main = document.querySelector("main");
const params = new URLSearchParams(location.search);
let o = Number(params.get("o") || 2),
  de = params.get("lang") === "de",
  dark = params.get("theme") === "dark",
  big = params.get("text") === "150";
const t = (a, b) => (de ? b : a);
const flows = [
  "entry partner handoff",
  "day reminder heard entry",
  "entry day reminder heard",
  "heard entry inline",
  "day reminder household entry heard",
  "day reminder entry heard",
].map((x, i) =>
  (x + " labor pay consent " + (i ? "" : "offer ") + "list").split(" "),
);
if (!flows[o]) o = 2;
const labels = {
  entry: ["First list", "Liste"],
  partner: ["Who shops", "Wer"],
  handoff: ["Handoff", "Teilen"],
  day: ["Shopping day", "Einkaufstag"],
  reminder: ["Reminder", "Erinnerung"],
  heard: ["Source", "Quelle"],
  inline: ["Day + reminder", "Tag + Erinnerung"],
  household: ["Household", "Haushalt"],
  labor: ["Setup", "Aufbau"],
  pay: ["Premium", "Premium"],
  consent: ["Consent", "Einwilligung"],
  offer: ["Reminder", "Erinnerung"],
  list: ["Guest list", "Gastliste"],
};
let s, step, timer, overlay, c;
const key = () => "snacklist.od.v1." + o;
function start(resume = false) {
  s = {
    days: [],
    hour: 19,
    minute: 0,
    before: true,
    raw: "",
    items: [],
    done: [],
    who: 0,
    anchor: 5,
  };
  const saved = resume && localStorage.getItem(key());
  if (saved) {
    Object.assign(s, JSON.parse(saved));
    s.raw = s.items.join("\n");
    s.edited = true;
  }
  go(saved ? "list" : flows[o][0]);
}
function persist() {
  const { items, done, remind, days, before, hour, minute, anchor } = s;
  localStorage.setItem(
    key(),
    JSON.stringify({ items, done, remind, days, before, hour, minute, anchor }),
  );
}
function go(next, inspect = false) {
  overlay = "";
  step = next;
  if (next === "list" && !inspect) persist();
  render(inspect);
}
function advance() {
  go(flows[o][flows[o].indexOf(step) + 1]);
}
function render(inspect = false) {
  clearTimeout(timer);
  timer = null;
  c = copy[de ? "de" : "en"];
  root.lang = de ? "de" : "en";
  root.dataset.theme = dark ? "dark" : "light";
  const i = flows[o].indexOf(step);
  main.innerHTML = `<header><a href="/">← ${t("All rounds", "Alle Runden")}</a> / OD · 02 JAN 2027<h1>Onboarding Direct</h1><p>${t("How should we structure a direct, question-first onboarding flow (no feature-intro screens, no yes/no paywall pre-screens) so people answer directly, reach their working list fast, and see Premium clearly?", "Wie kommen Menschen mit direkten Fragen ohne Einführung oder Premium-Vorabfrage schnell zur nutzbaren Liste und sehen das Premium-Angebot klar?")}</p></header>
 <nav>${[
   ["lang", ["EN", "DE"], de],
   ["theme", t(["Light", "Dark"], ["Hell", "Dunkel"]), dark],
   ["size", ["100%", "150%"], big],
 ]
   .map(
     ([k, a, v]) =>
       `<div>${a.map((x, j) => btn(k, x, j, v === !!j)).join("")}</div>`,
   )
   .join("")}${btn("restart", t("Restart", "Neustart"))}</nav>
 <div class="grid"><aside><div class="options">${titles()
   .map((x, j) => btn("option", `<b>OD${j}</b> ${x}`, j, o === j))
   .join("")}</div>
 <h3>${t("Jump to step", "Schritt auswählen")}</h3><div class="wrap">${flows[o].map((x, j) => btn("jump", `${j + 1} · ${t(...labels[x])}`, x, i === j)).join("")}</div>
 <p>${t("Use mock groceries only. Guest lists stay in this browser per option. Restart opens a fresh draft. No payments, messages or tracking.", "Nur Beispieldaten verwenden. Gastlisten bleiben pro Variante im Browser. Neustart öffnet einen neuen Entwurf. Keine Zahlungen, Nachrichten oder Analyse.")}</p></aside>
 <section class="ak-phone" style="--ts:${big ? 1.5 : 1}" data-step="${step}"><div class="ak-phone-inner">
 <div class="ak-status">9:41 <span>▴ ᯤ ▰</span></div>
 ${phone(i)}<div class="home"></div></div></section>
 <article>${notes()}</article></div>`;
  setupWheels();
  if (step === "labor" && !inspect) timer = setTimeout(advance, 1800);
  if ((step === "inline" || overlay === "picker") && s.days.length)
    main.querySelector(".scroll").scrollTop =
      main.querySelector(".scroll").scrollHeight;
  main.querySelector(".ak-phone h2")?.focus({ preventScroll: true });
}
main.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const { act: a, v } = b.dataset,
    n = +v;
  if (a === "option") {
    if (o === n) return;
    o = n;
    history.replaceState(null, "", "?o=" + o);
    return start(true);
  }
  if (a === "restart") return start();
  if (a === "jump") {
    if (o && !s.days.length && ["reminder", "labor", "pay"].includes(v))
      s.days = [5];
    if (
      !s.raw &&
      !s.edited &&
      !s.items.length &&
      ["labor", "pay", "list", "handoff"].includes(v)
    )
      s.items = parse(t("6 eggs, 2x milk, Bread", "6 Eier, 2x Milch, Brot"));
    return go(v, true);
  }
  if (a === "lang") de = !!n;
  else if (a === "theme") dark = !!n;
  else if (a === "size") big = !!n;
  else if (a === "back") return go(flows[o][flows[o].indexOf(step) - 1]);
  else if (a === "consent") {
    s.consent = !!n;
    return advance();
  } else if (a === "next" || a === "close") {
    if (step === "entry") s.items = parse(s.raw);
    return advance();
  } else if (a === "account" || a === "preview" || a === "picker") overlay = a;
  else if (a === "cancel") overlay = "";
  else if (a === "shared") return go("labor");
  else if (a === "day") {
    if (o === 5 && n < 7) {
      s.days = s.days.filter((x) => x !== 7);
      toggle(s.days, n);
    } else s.days = [n];
    if (o !== 3 && o !== 5 && !overlay) return advance();
  } else if (a === "who") {
    s.who = n;
    return advance();
  } else if (a === "heard") {
    s.source = v;
    return advance();
  } else if (a === "offset") s.before = !!n;
  else if (a === "custom") s.custom = true;
  else if (a === "preset" || a === "save" || a === "no") {
    if (a === "preset") {
      s.before = !!n;
      s.hour = n ? 18 : 9;
      s.minute = 0;
    }
    s.remind = a !== "no";
    return advance();
  } else if (a === "staple") {
    const field = main.querySelector("textarea");
    field.value += (field.value.trim() ? ", " : "") + v;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  } else if (a === "tick") {
    toggle(s.done, n);
    persist();
  } else if (a === "add") {
    const field = main.querySelector("input");
    if (!field.value.trim()) return;
    s.items.push(...parse(field.value));
    s.raw = s.items.join("\n");
    persist();
  }
  const y = main.querySelector(".scroll")?.scrollTop;
  render(step === "labor" && !timer);
  if (["tick", "offset", "custom"].includes(a))
    main.querySelector(".scroll").scrollTop = y;
};
main.oninput = (e) => {
  if (e.target.matches("textarea")) {
    s.raw = e.target.value;
    s.edited = true;
    s.items = parse(s.raw);
    s.done = [];
    if (!s.raw) s.pasted = false;
    main.querySelector("#chips").innerHTML = chips();
  }
  if (e.target.matches("select")) {
    s.anchor = +e.target.value;
    render();
  }
};
main.onpaste = (e) => {
  if (e.target.matches("textarea")) s.pasted = true;
};
main.onkeydown = (e) => {
  if (e.key === "Enter" && e.target.matches("input"))
    main.querySelector("[data-act=add]").click();
};
start(true);
