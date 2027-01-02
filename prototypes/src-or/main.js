const root = document.documentElement,
  main = document.querySelector("main");
const params = new URLSearchParams(location.search);
let o = Number(params.get("o") || 2),
  de = params.get("lang") === "de",
  dark = params.get("theme") === "dark",
  big = params.get("text") === "150";
if (![0, 1, 2, 3, 4, 5].includes(o)) o = 2;
const t = (a, b) => (de ? b : a);
const flows = {
  2: "entry day reminder heard labor pay consent list".split(" "),
};
const inline = () => o === 2 || o === 5;
let s, step, timer, overlay, c, inspect;
function flow() {
  if (!o) return flows[2];
  return [
    "entry",
    "who",
    o === 1 && s.who && "invite",
    "day",
    !inline() && "reminder",
    "heard",
    o === 3 && s.who && "invite",
    o !== 5 && "labor",
    "pay",
    "consent",
    "list",
  ].filter(Boolean);
}
const labels = {
  entry: ["First list", "Liste"],
  who: ["Who shops", "Wer"],
  invite: ["Invite", "Einladen"],
  day: ["Day", "Tag"],
  reminder: ["Reminder", "Erinnerung"],
  heard: ["Source", "Quelle"],
  labor: ["Setup", "Aufbau"],
  pay: ["Premium", "Premium"],
  consent: ["Consent", "Einwilligung"],
  list: ["Ready list", "Einkaufsliste"],
};
function start() {
  s = {
    items: [],
    done: [],
    days: [],
    hour: 19,
    minute: 0,
    before: true,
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
  main.innerHTML = `<header><a href="/">← ${t("All rounds", "Alle Runden")}</a> / OR · 02 JAN 2027<h1>Onboarding Refined</h1></header>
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
   .map((x, j) => btn("option", "<b>OR" + j + "</b> " + x, j, o === j))
   .join("")}</div>
 <h3>${t("Jump to step", "Schritt auswählen")}</h3><div class="wrap">${flow()
   .filter((x) => o !== 5 || x !== "labor")
   .map((x, j) =>
     btn(
       "jump",
       j +
         1 +
         " · " +
         (x === "day" && inline()
           ? t("Day + reminder", "Tag + Erinnerung")
           : t(...labels[x])),
       x,
       x === step,
     ),
   )
   .join("")}</div>
 <p>${t("Demo only. Restart clears this list. No payments, messages, notifications or tracking.", "Nur Demo. Neustart leert die Liste. Keine Zahlungen, Nachrichten, Mitteilungen oder Analyse.")}</p></aside>
 <section class="ak-phone" style="--ts:${big ? 1.5 : 1}" data-o="${o}" data-step="${step}"><div class="ak-phone-inner"><div class="ak-status">9:41 <span>▴ ᯤ ▰</span></div>${phone(i)}<div class="home"></div></div></section>
 <article>${notes()}</article></div>`;
  od.setupWheels();
  suggest();
  if ((step === "labor" && !inspect) || s.busy)
    timer = setTimeout(advance, o === 5 ? 700 : 1500);
  if (step === "day" && inline() && s.days.length)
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
      if (!s.days.length && v === "reminder") s.days = [5];
      if (!s.edited && !s.items.length && !s.raw && ["pay", "list"].includes(v))
        add(t("6 eggs, 2x milk, Bread", "6 Eier, 2x Milch, Brot"));
      return go(v, true);
    case "back":
      return go(flow()[flow().indexOf(step) - 1]);
    case "next":
      if (step === "entry") {
        if (o) add(s.raw);
        else s.items = od.parse(s.raw);
        s.edited = true;
      }
      return advance();
    case "who":
      s.who = n;
      s.invited = false;
      s.dismissed = false;
      if (o !== 5 || !n) return advance();
      break;
    case "toggle":
      s.invited = !s.invited;
      break;
    case "invite":
      s.invited = true;
      if (step === "invite") return advance();
      break;
    case "dismiss":
      s.dismissed = true;
      break;
    case "day":
      s.days = [n];
      if (!inline()) return advance();
      break;
    case "offset":
      s.before = !!n;
      break;
    case "save":
    case "no":
      s.remind = a === "save";
      return advance();
    case "heard":
      s.source = v;
      if (o !== 5) return advance();
      s.busy = true;
      break;
    case "plan":
      s.plan = n;
      break;
    case "buy":
    case "account":
      overlay = "account";
      break;
    case "cancel":
      overlay = "";
      break;
    case "close":
    case "consent":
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
  if (["tick", "plan", "offset", "toggle"].includes(a))
    main.querySelector(".scroll").scrollTop = scroll;
  if (["suggest", "add"].includes(a))
    main.querySelector("input").focus({ preventScroll: true });
};
main.oninput = (e) => {
  if (e.target.matches("select")) {
    s.anchor = +e.target.value;
    render();
  }
  if (e.target.matches("input,textarea")) {
    s.raw = e.target.value;
    s.edited = true;
    suggest();
  }
};
main.onkeydown = (e) => {
  if (e.key === "Enter" && e.target.matches("input") && !e.isComposing)
    main.querySelector("[data-act=add]").click();
};
start();
