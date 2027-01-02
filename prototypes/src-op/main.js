const root = document.documentElement,
  main = document.querySelector("main");
const params = new URLSearchParams(location.search);
let o = Number(params.get("o") || 1),
  de = params.get("lang") === "de",
  dark = params.get("theme") === "dark",
  big = params.get("text") === "150";
if (![0, 1, 2, 3, 4, 5].includes(o)) o = 2;
const t = (a, b) => (de ? b : a);
const { btn, primary, art, title, esc, rows, toggle } = od;
let s, step, timer, overlay, c, inspect;
const labels = {
  entry: ["First list", "Liste"],
  who: ["Who", "Wer"],
  stores: ["Stores", "Läden"],
  day: ["Day", "Tag"],
  reminder: ["Reminder", "Erinnerung"],
  heard: ["Source", "Quelle"],
  labor: ["Setup", "Aufbau"],
  pay: ["Paywall", "Premium"],
  juice: ["Subscribe Juice", "Abo-Erfolg"],
  invite: ["Invite", "Einladen"],
  consent: ["Consent", "Einwilligung"],
  welcome: ["Welcome", "Willkommen"],
  list: ["In-App List", "In-App-Liste"],
};
const flow = () =>
  o
    ? Object.keys(labels)
    : "entry who day heard labor pay consent list".split(" ");
function start() {
  s = {
    items: [],
    shops: [],
    query: "",
    tab: 0,
    done: [],
    days: [],
    hour: 19,
    minute: 0,
    before: !o,
    anchor: 5,
    who: null,
    raw: "",
    plan: 0,
  };
  go("entry");
}
function go(name, hold = false) {
  overlay = "";
  s.busy = false;
  step = name;
  s.frame = 0;
  s.tab = 0;
  inspect = hold;
  render();
}
function advance() {
  go(flow()[flow().indexOf(step) + 1]);
}
function render() {
  clearTimeout(timer);
  root.lang = de ? "de" : "en";
  c = copy[root.lang];
  root.dataset.theme = dark ? "dark" : "light";
  const i = flow().indexOf(step);
  main.innerHTML = `<header><a href="/">← ${t("All rounds", "Alle Runden")}</a> / OP · 02 JAN 2027<h1>Onboarding Paywall & Flow</h1></header>
 <nav>${[
   ["lang", ["EN", "DE"], de],
   ["theme", t(["Light", "Dark"], ["Hell", "Dunkel"]), dark],
   ["size", ["100%", "150%"], big],
 ]
   .map(
     ([k, a, v]) =>
       "<div>" + a.map((x, j) => btn(k, x, j, v === !!j)).join("") + "</div>",
   )
   .join("")}${btn("restart", t("Restart", "Neustart"))}</nav>
 <div class="grid"><aside><div class="options">${titles()
   .map((x, j) => btn("option", "<b>OP" + j + "</b> " + x, j, o === j))
   .join("")}</div>
 <h3>${t("Jump to step", "Schritt auswählen")}</h3><div class="wrap">${flow()
   .filter((x) => x !== "invite" || s.who !== 0)
   .map((x, j) =>
     btn(
       "jump",
       j +
         1 +
         " · " +
         (x === "day" && !o
           ? t("Day + reminder", "Tag + Erinnerung")
           : t(...labels[x])),
       x,
       x === step,
     ),
   )
   .join("")}</div>
 <p>${t("Demo only. Restart clears this list. No payments, messages, notifications or tracking.", "Nur Demo. Neustart leert die Liste. Keine Zahlungen, Nachrichten, Mitteilungen oder Analyse.")}</p></aside>
 <section class="ak-phone ${o ? "op" : ""}" style="--ts:${big ? 1.5 : 1}" data-o="${o || 2}" data-step="${step}"><div class="ak-phone-inner"><div class="ak-status">9:41 <span>▴ ᯤ ▰</span></div>${o ? phone(i) : baseline.phone(i)}<div class="home"></div></div></section>
 <article>${notes()}</article></div>`;
  od.setupWheels();
  if (!o) baseline.suggest();
  if (step === "labor") {
    if (o) progress();
    else if (!inspect) timer = setTimeout(advance, 1500);
  }
  if (step === "pay" && o) animate();
  if (step === "day" && !o && s.days.length)
    main.querySelector(".scroll").scrollTop = 9999;
}
function add(value) {
  s.items.push(
    ...value
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  );
  s.raw = "";
}
main.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b || (s.busy && b.closest(".ak-phone"))) return;
  const { act: a, v } = b.dataset,
    n = +v;
  const scroll = main.querySelector(".scroll").scrollTop;
  switch (a) {
    case "option":
      o = n;
      history.replaceState(null, "", "?o=" + o);
      return start();
    case "restart":
      return start();
    case "lang":
      de = !!n;
      break;
    case "theme":
      dark = !!n;
      break;
    case "size":
      big = !!n;
      break;
    case "jump":
      s.manage = false;
      s.edit = false;
      s.fromList = false;
      if (!s.days.length) s.days = [5];
      if (o && s.who === null && flow().indexOf(v) >= 6) {
        s.who = 2;
        if (!s.edited && !s.shops.length) {
          s.shops = de ? ["REWE", "dm"] : ["Costco", "Target"];
          s.remind = true;
        }
      }
      if (v === "invite") {
        s.signed = true;
        s.fromList = false;
      }
      if (v === "juice") {
        s.paid = true;
        s.signed = false;
      }
      if (v === "pay") {
        s.paid = s.signed = false;
      }
      if (
        !s.edited &&
        !s.items.length &&
        !s.raw &&
        ["pay", "labor", "list"].includes(v)
      )
        add(t("6 eggs, 2x milk, Bread", "6 Eier, 2x Milch, Brot"));
      return go(v, true);
    case "back":
      if (s.manage) {
        s.manage = false;
        return go("list");
      }
      return go(flow()[flow().indexOf(step) - 1]);
    case "next":
      if (step === "entry") {
        add(s.raw);
        s.edited = true;
      }

      if (step === "stores" && s.query.trim()) choose(s.query);
      if (s.manage) {
        s.manage = false;
        return go("list");
      }
      return advance();
    case "who":
      s.who = n;
      s.sent = false;
      s.invited = false;
      s.dismissed = false;
      return advance();
    case "remove":
      s.items.splice(n, 1);
      s.edited = true;
      break;
    case "shop":
      choose(v);
      break;
    case "custom":
      if (s.query.trim()) choose(s.query);
      break;
    case "demo":
      s.frame = n;
      break;
    case "expand":
      s.expanded = !s.expanded;
      if (!s.expanded && s.plan === 2) s.plan = 0;
      break;
    case "signup":
      s.fromList = step !== "juice";
      s.signed = true;
      return go(s.who ? "invite" : step === "juice" ? "consent" : "list");
    case "invite":
      s.fromList = true;
      return go(s.signed ? "invite" : "signup");
    case "send":
    case "later":
      s.sent = a === "send";
      return go(s.fromList ? "list" : "consent");
    case "open":
      return go("list");
    case "switch":
      s.switching = !s.switching;
      break;
    case "tab":
      s.edit = false;
      s.tab = n;
      break;
    case "edit":
      s.edit = !s.edit;
      break;
    case "manage":
      s.manage = true;
      return go(v);
    case "day":
      s.days = [n];
      if (o) return advance();
      break;
    case "offset":
      s.before = !!n;
      break;
    case "save":
    case "no":
      s.remind = a === "save";
      if (s.manage) {
        s.manage = false;
        return go("list");
      }
      return advance();
    case "heard":
      s.source = v;
      return advance();
    case "plan":
      s.plan = n;
      break;
    case "buy":
      if (o) {
        s.paid = true;
        s.fromList = false;
        return go("juice");
      }
    case "account":
      overlay = "account";
      break;
    case "cancel":
      overlay = "";
      break;
    case "close":
      if (o) return go("consent");
    case "consent":
      s.consent = !!n;
      return advance();
    case "tick":
      toggle(s.done, n);
      break;
    case "quick":
      add(v);
      break;
    case "suggest":
      add(s.raw.slice(0, s.raw.lastIndexOf(",") + 1) + v);
      break;
    case "add":
      add(main.querySelector("input").value);
      break;
  }
  render();
  if (
    ["shop", "demo", "expand", "tick", "plan", "offset", "toggle"].includes(a)
  )
    main.querySelector(".scroll").scrollTop = scroll;
  if (["quick", "suggest", "add"].includes(a))
    main.querySelector("input").focus({ preventScroll: true });
};
main.oninput = (e) => {
  if (e.target.matches("select")) {
    s.anchor = +e.target.value;
    render();
  }
  if (e.target.id === "store") {
    s.query = e.target.value;
    main.querySelector("#results").innerHTML = results();
    return;
  }
  if (e.target.matches("input,textarea")) {
    s.raw = e.target.value;
    s.edited = true;
    baseline.suggest();
  }
};
main.onkeydown = (e) => {
  if (e.key === "Enter" && e.target.matches("input") && !e.isComposing)
    main
      .querySelector(
        e.target.id === "store" ? "[data-act=custom]" : "[data-act=add]",
      )
      .click();
};
start();
// Keep suggestions in place until the remove click has landed.
main.addEventListener("mousedown", (e) => {
  if (e.target.closest('[data-act="remove"]')) e.preventDefault();
});
