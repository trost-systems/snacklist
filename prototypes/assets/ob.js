const copy={"en":{"flatFirst":"Your first list","listMain":"Shopping list","marketNameStores":"Name and stores","marketLocalDraft":"Only on this device","marketLocalInfo":"Your list starts private. Share it whenever you like.","marketStartEmpty":"Start with an empty list","joinWithCode":"Join with a code","addFieldHint":"What do you need?","onboardingNext":"Continue","done":"Done"},"de":{"flatFirst":"Deine erste Liste","listMain":"Einkaufsliste","marketNameStores":"Name und Läden","marketLocalDraft":"Nur auf diesem Gerät","marketLocalInfo":"Deine Liste ist privat, bis du sie teilst.","marketStartEmpty":"Mit leerer Liste starten","joinWithCode":"Mit Code beitreten","addFieldHint":"Was brauchst du?","onboardingNext":"Weiter","done":"Fertig"}};
const products = {
  milk: ["Milk", "Milch"],
  bread: ["Bread", "Brot"],
  eggs: ["Eggs", "Eier"],
  banana: ["Bananas", "Bananen"],
  paste: ["Toothpaste", "Zahnpasta"],
  oil: ["Olive oil", "Olivenöl"],
  salt: ["Salt", "Salz"],
  pasta: ["Pasta", "Nudeln"],
  tomatoes: ["Tomatoes", "Tomaten"],
  basil: ["Basil", "Basilikum"],
  cheese: ["Cheese", "Käse"],
};
const staples = ["milk", "bread", "eggs", "banana"];
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const name = (x) => (Object.hasOwn(products, x) ? t(...products[x]) : esc(x));
const img = (x, cls = "") =>
  `<img class="${cls}" alt="" src="../../synced/${x}.png">`;
const icon = (x) => img(Object.hasOwn(products, x) ? x : "bag");
const recipe = () => [
  ...(s.meal ? ["bread", "cheese", "eggs"] : ["pasta", "tomatoes", "basil"]),
  "oil",
  "salt",
];
const sample = () =>
  o === 5
    ? [...staples, "paste", "salt"]
    : o === 4
      ? ["milk", "bread"]
      : ["milk", "eggs"];
const stores = () =>
  t(["Trader Joe’s", "Costco", "Whole Foods"], ["REWE", "dm", "EDEKA"]);
const example = () =>
  t(
    "• Milk, bread\n- eggs\nbananas; toothpaste\n+ salt",
    "• Milch, Brot\n- Eier\nBananen; Zahnpasta\n+ Salz",
  );
function parseSingle(x) {
  return (
    Object.keys(products).find((k) =>
      products[k].some((p) => p.toLowerCase() === x.toLowerCase()),
    ) || x
  );
}
function parse(raw) {
  return [
    ...new Set(
      raw
        .split(/[,;\n]+/)
        .map((x) => x.replace(/^\s*[-•+*✓ ]+/, "").trim())
        .filter(Boolean)
        .map(parseSingle),
    ),
  ];
}
function toggle(array, key) {
  const i = array.indexOf(key);
  if (i < 0) array.push(key);
  else array.splice(i, 1);
}
function handle(act, v) {
  const i = Number(v);
  switch (act) {
    case "back":
      step = historySteps.pop() || flows[o][0];
      s.notice = "";
      return render();
    case "next":
      return next();
    case "go":
      return go(v);
    case "meal":
      s.meal = i;
      s.home = [];
      s.items = recipe();
      return next();
    case "subtract":
      toggle(s.home, v);
      s.items = recipe().filter((x) => !s.home.includes(x));
      break;
    case "store":
      s.stores = i < 0 ? [] : [i];
      return next();
    case "stores":
      toggle(s.stores, i);
      break;
    case "answer":
      s.answers[step] = i;
      return next();
    case "add":
      v = parseSingle(v);
      if (v && !s.items.includes(v)) s.items.push(v);
      if (step.startsWith("add")) {
        (s.assignments ??= new Map()).set(v, +step.slice(3));
        return handle("back");
      }
      break;
    case "toggle":
      toggle(s.items, v);
      break;
    case "remove":
      s.items.splice(i, 1);
      break;
    case "edit":
      s.edit = !s.edit;
      break;
    case "check":
      toggle((s.checked ??= []), s.items[i]);
      break;
    case "rename":
      s.title = v;
      return handle("back");
    case "example":
      s.raw = example();
      break;
    case "parse":
      s.items = parse(s.raw ?? example());
      if (s.items.length) return next();
      s.notice = t("Add an item first.", "Füge zuerst einen Artikel hinzu.");
      break;
    case "consent":
      // Only the explicit yes path retains a preference snapshot in memory.
      s.preferences =
        v === "yes"
          ? {
              ...s.answers,
              meal: s.meal,
              stores: [...s.stores],
              pantry: [...s.home],
            }
          : null;
      s.answers = {};
      s.home = [];
      delete s.meal;
      delete s.raw;
      historySteps = [];
      return next();
    case "join":
      if (v !== "246810") {
        s.notice = t(
          "Use the sample code 246810.",
          "Nutze den Beispielcode 246810.",
        );
        break;
      }
      s.items = ["bread", "milk"];
      s.title = t("Shared list", "Gemeinsame Liste");
      s.signed = true;
      return go("list");
    case "sign":
      s.signed = true;
      return go(v);
    case "plan":
      s.plan = i;
      break;
    case "buy":
      s.paid = s.plan;
      return go("list");
    case "restore":
      s.paid ??= 0;
      return go("more");
    case "dismiss":
      s.dismiss = true;
      break;
    case "restart":
      reset();
      return render();
  }
  render(true);
}
function tasks() {
  return [
    [],
    [
      t("Building your list…", "Liste wird erstellt …"),
      t("Grouping your staples", "Vorräte werden sortiert"),
    ],
    [
      t("Setting up your list", "Liste wird eingerichtet"),
      t("Removing items you have", "Vorräte werden abgezogen"),
      t("Grouping for your store", "Artikel werden nach Abteilung sortiert"),
    ],
    [
      t("Preparing shared list defaults", "Gemeinsame Liste wird vorbereitet"),
      t("Grouping by store", "Artikel werden nach Laden sortiert"),
    ],
    [
      t("Organizing items by store", "Artikel werden Läden zugeordnet"),
      t("Setting store order", "Reihenfolge der Läden wird festgelegt"),
    ],
    [
      t(
        "Cleaning up " + s.items.length + " items",
        s.items.length + " Artikel werden bereinigt",
      ),
      t("Assigning to stores", "Artikel werden Läden zugeordnet"),
    ],
  ][o];
}
const btn = (a, label, v = "", cls = "choice", extra = "") =>
  `<button class="${cls}" data-act="${a}" data-value="${esc(v)}" ${extra}>${label}</button>`;
const primary = (label, a = "next", v = "", disabled = false) =>
  btn(a, label, v, "primary", disabled ? "disabled" : "");
const select = (a, label, v, on) =>
  btn(a, label, v, "choice", `aria-pressed="${on}"`);
const p = (x) => `<p>${x}</p>`;
const h = (x) => `<h3>${x}</h3>`;
const count = () =>
  t(s.items.length + " to buy", s.items.length + " auf der Liste");
const summary = () =>
  `<section class="summary"><strong>${count()}</strong><div>${s.items.map(name).join(" · ")}</div></section>`;
function field(action, placeholder, label = "＋", value = "") {
  return `<form data-action="${action}"><input autocomplete="off" name="field" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(value)}" maxlength="80" required><button aria-label="${label === "＋" ? t("Add", "Hinzufügen") : label}">${label}</button></form>`;
}
function chips(keys) {
  return (
    '<div class="chips">' +
    keys
      .map((k) => select("toggle", icon(k) + name(k), k, s.items.includes(k)))
      .join("") +
    "</div>"
  );
}
function rows(edit = true, items = s.items) {
  return items
    .map((x) => {
      const checked = s.checked?.includes(x);
      return btn(
        edit ? "remove" : "check",
        icon(x) +
          `<span>${checked && !edit ? "<s>" + name(x) + "</s>" : name(x)}</span><b>${edit ? "×" : checked ? "✓" : "□"}</b>`,
        s.items.indexOf(x),
        "row",
        edit
          ? 'aria-label="' + t("Remove ", "Entfernen · ") + name(x) + '"'
          : 'aria-pressed="' + !!checked + '"',
      );
    })
    .join("");
}
function storeGroups() {
  const groups = s.stores.length
    ? s.stores.map((i) => stores()[i])
    : o === 5
      ? [stores()[0], stores()[1]]
      : [t("Groceries", "Lebensmittel")];
  return groups.map((store, i) => ({
    store,
    items: s.items.filter(
      (x) =>
        (s.assignments?.get(x) ??
          (x === "paste" && groups.length > 1 ? 1 : 0)) === i,
    ),
  }));
}
function labor() {
  const steps = tasks();
  const done = s.phase === steps.length;
  const groups = storeGroups();
  let preview = summary();
  if (o === 2 && s.phase < 2) {
    preview =
      '<section class="summary">' +
      recipe()
        .map((k) =>
          s.phase && s.home.includes(k) ? "<s>" + name(k) + "</s>" : name(k),
        )
        .join(" · ") +
      "</section>";
  } else if (done) {
    preview = groups
      .map(
        ({ store, items }) =>
          '<section class="summary"><strong>' +
          store +
          " · " +
          items.length +
          "</strong><div>" +
          items.map(name).join(" · ") +
          "</div></section>",
      )
      .join("");
  }
  return (
    img("pickle", "art") +
    h(
      done ? t("Your list is ready", "Deine Liste ist fertig") : steps[s.phase],
    ) +
    '<progress value="' +
    s.phase +
    '" max="' +
    steps.length +
    '"></progress>' +
    steps
      .slice(0, s.phase)
      .map((x) => '<div class="task">✓ ' + x + "</div>")
      .join("") +
    preview +
    (done ? primary(copy[t("en", "de")].onboardingNext) : "")
  );
}
function grouped() {
  const groups = storeGroups();
  return groups
    .map(({ store, items }, i) => {
      return (
        `<h4>${store}</h4>` +
        rows(!!s.edit, items) +
        (items.length ? "" : p(t("Nothing here yet.", "Noch keine Artikel."))) +
        (groups.length > 1
          ? btn("go", t("Add here", "Hier hinzufügen"), "add" + i)
          : "")
      );
    })
    .join("");
}
function plans() {
  return t(
    [
      "Yearly · $24.99/year",
      "Monthly · $3.99/month",
      "Lifetime · $149.99 once",
    ],
    [
      "Jährlich · 24,99 EUR/Jahr",
      "Monatlich · 3,99 EUR/Monat",
      "Lifetime · einmalig 149,99 EUR",
    ],
  );
}
const restore = () =>
  btn("restore", t("Restore purchases", "Käufe wiederherstellen"), "", "link");
const free = () =>
  btn("go", t("Continue free", "Weiter kostenlos nutzen"), "list", "secondary");
function paywall() {
  const details = t(
    [
      "Works out to about $2.08/month, billed yearly",
      "No trial",
      "One payment, no subscription",
    ],
    [
      "Rechnerisch rund 2,08 EUR pro Monat, abgerechnet jährlich",
      "Ohne Probezeit",
      "Einmalzahlung ohne Abo",
    ],
  );
  const legal =
    t(
      [
        "$24.99 today. Renews automatically at $24.99 each year.",
        "$3.99 today. Renews automatically at $3.99 each month.",
        "Pay $149.99 once today. No renewal.",
      ],
      [
        "Heute 24,99 EUR. Verlängert sich automatisch für 24,99 EUR pro Jahr.",
        "Heute 3,99 EUR. Verlängert sich automatisch für 3,99 EUR pro Monat.",
        "Heute einmalig 149,99 EUR. Keine Verlängerung.",
      ],
    )[s.plan] +
    (s.plan === 2
      ? ""
      : t(
          " Cancel in App Store subscriptions at least 24 hours before renewal.",
          " Mindestens 24 Stunden vor Verlängerung im App Store unter „Abos“ kündigen.",
        ));
  const buy = t(
    [
      "Subscribe yearly · $24.99",
      "Subscribe monthly · $3.99",
      "Buy Lifetime · $149.99",
    ],
    [
      "Zahlungspflichtig abonnieren · 24,99 EUR/Jahr",
      "Zahlungspflichtig abonnieren · 3,99 EUR/Monat",
      "Zahlungspflichtig kaufen · 149,99 EUR",
    ],
  )[s.plan];
  return (
    h("Snacklist Premium") +
    p(
      t(
        "Connect your own assistant. AI service sold separately.",
        "Verbinde deinen eigenen Assistenten. KI-Dienst separat erhältlich.",
      ),
    ) +
    plans()
      .map((x, i) =>
        select(
          "plan",
          `<span>${x}<small>${details[i]}</small></span>`,
          i,
          i === s.plan,
        ),
      )
      .join("") +
    "<small>" +
    t(
      "No account required to subscribe. Sign in anytime later to sync across devices.",
      "Für das Abo brauchst du kein Konto. Melde dich später an, um deine Geräte zu synchronisieren. Alle Preise inkl. MwSt.",
    ) +
    '</small><small aria-live="polite">' +
    legal +
    "</small>" +
    primary(buy, "buy") +
    free() +
    restore()
  );
}
function screen(c) {
  const add = field("add", c.addFieldHint);
  const more = (disabled = false) =>
    primary(c.onboardingNext, "next", "", disabled);
  const join = btn("go", c.joinWithCode, "join", "secondary");
  const shop = (multi) =>
    stores()
      .map((x, i) =>
        multi
          ? select("stores", x, i, s.stores.includes(i))
          : btn("store", x + " ›", i),
      )
      .join("");
  const answers = (choices) =>
    choices.map((x, i) => btn("answer", x, i)).join("");
  const sign = t(
    "Sign in to back up & sync",
    "Zum Sichern und Synchronisieren anmelden",
  );
  const status =
    s.paid == null ? t("Free", "Kostenlos") : "Premium · " + plans()[s.paid];
  const later = t("Later", "Später");
  switch (step) {
    case "today":
      return (
        h(c.flatFirst) +
        btn(
          "go",
          `<span>${esc(s.title || c.listMain)}<small>${s.stores.map((i) => stores()[i]).join(" · ") || c.marketNameStores}</small></span>›`,
          "settings",
          "row",
        ) +
        (s.items.length
          ? h(count()) + rows()
          : chips(["oil", "milk", "salt", "paste"])) +
        p(s.items.length ? c.marketLocalDraft : c.marketLocalInfo) +
        '<div class="push"></div>' +
        add +
        primary(
          s.items.length
            ? t("Continue · ", "Weiter · ") + count()
            : c.marketStartEmpty,
        ) +
        join
      );
    case "settings":
      return (
        h(c.marketNameStores) +
        shop(true) +
        field("rename", c.listMain, c.done, s.title || c.listMain)
      );
    case "account":
      return (
        h(t("Save your list", "Liste speichern")) +
        primary(
          t("Create account · demo", "Konto erstellen · Demo"),
          "sign",
          "invite",
        )
      );
    case "invite":
      return (
        h(t("Invite someone?", "Jemanden einladen?")) +
        btn("go", t("Show invitation", "Einladung anzeigen"), "text") +
        primary(later)
      );
    case "entry":
      return (
        `<div class="hero">${img(o === 2 ? "dinner" : "pickle")}</div>` +
        h(
          t(
            [
              "",
              "What do you need?",
              "What’s for dinner?",
              "One list for everyone",
              "Where do you shop?",
              "Already have a list?",
            ],
            [
              "",
              "Was brauchst du?",
              "Was gibt’s heute Abend?",
              "Eine Liste für alle",
              "Wo kaufst du ein?",
              "Hast du schon eine Liste?",
            ],
          )[o],
        ) +
        p(
          t(
            [
              "",
              "Start with one thing you really need.",
              "Choose a meal. Cross off what’s in the kitchen. Take the rest shopping.",
              "Set up the next shop together, even if you take turns.",
              "Plan the stops in order and pack the first basket.",
              "Turn a message or note into a shopping list.",
            ],
            [
              "",
              "Beginne mit einem Artikel, den du wirklich brauchst.",
              "Wähle ein Gericht. Streiche deine Vorräte. Kauf den Rest ein.",
              "Plant den Einkauf gemeinsam, auch wenn ihr euch abwechselt.",
              "Lege die Reihenfolge fest und fülle den ersten Korb.",
              "Mach aus einer Nachricht oder Notiz eine Einkaufsliste.",
            ],
          )[o],
        ) +
        '<div class="push"></div>' +
        primary(
          t(
            [
              "",
              "Add my first item",
              "Pick a meal",
              "Plan together",
              "Choose stores",
              "Paste a list",
            ],
            [
              "",
              "Ersten Artikel hinzufügen",
              "Gericht wählen",
              "Gemeinsam planen",
              "Läden wählen",
              "Liste einfügen",
            ],
          )[o],
        ) +
        join
      );
    case "join":
      return (
        h(c.joinWithCode) +
        p(
          t(
            "Try 246810 to preview a shared list. Joining simulates sign-in.",
            "Mit 246810 öffnest du eine gemeinsame Liste. Die Anmeldung wird simuliert.",
          ),
        ) +
        field("join", "Code", t("Join", "Beitreten"))
      );
    case "item":
    case "shared":
      return (
        h(
          step === "shared"
            ? t("What do you both need?", "Was braucht ihr beide?")
            : c.addFieldHint,
        ) +
        add +
        (s.items.length ? rows() : chips(staples)) +
        more(!s.items.length)
      );
    case "staples":
      return (
        h(t("Any staples?", "Noch etwas für den Vorrat?")) +
        chips(staples) +
        summary() +
        more(!s.items.length)
      );
    case "meal":
      return (
        h(t("Pick a meal", "Wähle ein Gericht")) +
        btn("meal", icon("pasta") + t("Tomato pasta", "Tomatenpasta"), 0) +
        btn(
          "meal",
          icon("eggs") + t("Egg & cheese toast", "Käsetoast mit Ei"),
          1,
        )
      );
    case "subtract":
      return (
        h(t("Already at home?", "Schon zu Hause?")) +
        p(
          t(
            "Tap to take it off the list. Tap again to undo.",
            "Tippe zum Streichen. Erneutes Tippen macht es rückgängig.",
          ),
        ) +
        recipe()
          .map((k) =>
            select(
              "subtract",
              icon(k) +
                (s.home.includes(k) ? "<s>" + name(k) + "</s> ✓" : name(k)),
              k,
              s.home.includes(k),
            ),
          )
          .join("") +
        summary() +
        more()
      );
    case "store":
      return (
        h(t("Choose a supermarket", "Wähle einen Supermarkt")) +
        shop(false) +
        btn("store", t("Decide later", "Später entscheiden"), -1)
      );
    case "stores":
      return (
        h(t("Pick your stops in order", "Wähle deine Läden der Reihe nach")) +
        shop(true) +
        p(s.stores.map((i) => stores()[i]).join(" → ")) +
        more(!s.stores.length)
      );
    case "pack":
      return (
        h(stores()[s.stores[0]]) +
        p(
          t(
            "Pick two or three staples for your first stop.",
            "Wähle zwei oder drei Artikel für den ersten Laden.",
          ),
        ) +
        chips(staples) +
        summary() +
        more(s.items.length < 2 || s.items.length > 3)
      );
    case "friction":
      return (
        h(t("What slows you down?", "Was kostet dich Zeit?")) +
        answers(
          t(
            [
              "Forgotten items",
              "Backtracking",
              "Coordinating with others",
              "Skip",
            ],
            [
              "Vergessene Artikel",
              "Doppelte Wege",
              "Absprachen",
              "Überspringen",
            ],
          ),
        )
      );
    case "partner":
      return (
        h(t("Who shops with you?", "Wie kauft ihr ein?")) +
        answers(
          t(
            ["We take turns", "Shop together", "Just me"],
            ["Wir wechseln uns ab", "Wir gehen zusammen", "Nur ich"],
          ),
        )
      );
    case "home":
      return (
        h(t("Who’s this shop for?", "Für wen kaufst du ein?")) +
        answers(
          t(
            ["Just me", "Two of us", "Family or flatmates", "Skip"],
            ["Nur für mich", "Für uns zwei", "Familie oder WG", "Überspringen"],
          ),
        )
      );
    case "paste":
      return (
        h(t("From WhatsApp or Notes", "Aus WhatsApp oder Notizen")) +
        p(
          t(
            "Example data only. Separate items with commas or new lines.",
            "Nur Beispieldaten. Trenne Artikel mit Kommas oder Zeilenumbrüchen.",
          ),
        ) +
        `<textarea aria-label="${c.listMain}">${esc(s.raw ?? example())}</textarea>` +
        btn("example", t("Use example", "Beispiel einsetzen")) +
        primary(t("Review items", "Artikel prüfen"), "parse")
      );
    case "review":
      return (
        h(t("Check your items", "Prüfe deine Artikel")) +
        rows() +
        add +
        more(!s.items.length)
      );
    case "labor":
      return labor();
    case "consent":
      return (
        summary() +
        h(t("Remember your answers?", "Antworten merken?")) +
        p(
          t(
            "Optional. Save these answers on this device for better suggestions next time. Either way, your list stays.",
            "Freiwillig. Speichere deine Antworten auf diesem Gerät für passendere Vorschläge beim nächsten Mal. Deine Liste bleibt in jedem Fall erhalten.",
          ),
        ) +
        btn("consent", t("Save answers", "Antworten speichern"), "yes") +
        btn("consent", t("Don’t save answers", "Nicht speichern"), "no")
      );
    case "handoff":
      return (
        h(t("Pass the list along?", "Liste weitergeben?")) +
        summary() +
        btn("go", t("Share text now", "Jetzt als Text teilen"), "text") +
        btn(
          "sign",
          t(
            "Sign in for a live shared list",
            "Für eine gemeinsame Live-Liste anmelden",
          ),
          "bridge",
        ) +
        btn("next", later)
      );
    case "text":
      return (
        h(t("Share preview", "Vorschau zum Teilen")) +
        summary() +
        p(
          t(
            "Demo only. Nothing sent.",
            "Nur eine Demo. Es wurde nichts gesendet.",
          ),
        ) +
        primary(c.done, "go", o ? "bridge" : "pay")
      );
    case "bridge":
      return (
        img("bag", "art") +
        summary() +
        h(
          t(
            [
              "",
              "Forgot a staple?",
              "Dinner plans changed?",
              "Shopping in turns?",
              "One more stop?",
              "Another message?",
            ],
            [
              "",
              "Etwas vergessen?",
              "Doch ein anderes Abendessen?",
              "Wechselt ihr euch ab?",
              "Noch ein Laden?",
              "Noch eine Nachricht?",
            ],
          )[o],
        ) +
        p(
          t(
            [
              "",
              "Ask your assistant to add a staple from chat.",
              "Next time, your assistant can update this list from chat.",
              "Ask your assistant to update the list before the next handoff.",
              "Tell your assistant which store to add an item to.",
              "Your assistant can add the next message to this list.",
            ],
            [
              "",
              "Lass deinen Assistenten im Chat Vorräte ergänzen.",
              "Beim nächsten Mal kann dein Assistent diese Liste im Chat aktualisieren.",
              "Lass deinen Assistenten die Liste vor der Übergabe aktualisieren.",
              "Sag deinem Assistenten, in welchen Laden der Artikel gehört.",
              "Dein Assistent kann die nächste Nachricht in diese Liste übernehmen.",
            ],
          )[o],
        ) +
        primary(t("Explore Premium", "Premium entdecken")) +
        free()
      );
    case "pay":
      return paywall();
    case "list":
      return (
        h(esc(s.title || c.listMain)) +
        (s.paid != null ? p(status) : "") +
        (!s.signed && !s.dismiss
          ? `<div class="summary">${btn("sign", sign, "list", "link")}${btn("dismiss", later, "", "link")}</div>`
          : "") +
        add +
        btn(
          "edit",
          s.edit ? c.done : t("Edit list", "Liste bearbeiten"),
          "",
          "link",
        ) +
        grouped()
      );
    case "add0":
    case "add1":
    case "add2":
      return h(c.addFieldHint) + add;
    case "more":
      return (
        h(t("More", "Mehr")) +
        p(
          s.signed
            ? t("Signed in · Sync on", "Angemeldet · Synchronisierung aktiv")
            : t(
                "Anonymous · Only on this device",
                "Anonym · Nur auf diesem Gerät",
              ),
        ) +
        (!s.signed ? btn("sign", sign, "more") : "") +
        p(status) +
        restore() +
        (o
          ? p(
              s.preferences
                ? t("Answers saved · demo", "Antworten gespeichert · Demo")
                : t("Answers not saved", "Antworten nicht gespeichert"),
            )
          : "") +
        btn("restart", t("Restart demo", "Demo neu starten"))
      );
  }
}
function phone() {
  const post = ["list", "more"].includes(step);
  const index = flows[o].indexOf(step),
    c = copy[t("en", "de")];
  const back =
    !post &&
    historySteps.length &&
    (step !== "bridge" || o === 3) &&
    step !== "handoff"
      ? btn("back", "‹", "", "back", 'aria-label="' + t("Back", "Zurück") + '"')
      : "";
  return `<section class="ak-phone" style="--ts:${big ? 1.5 : 1}"><div class="ak-phone-inner">
 <div class="ak-status">9:41<span class="ak-status-icons"><i class="ak-status-signal"></i><i class="ak-status-battery"></i></span></div>
 <header>${back}${img("sprig-full").replace('alt=""', 'alt="Snacklist"')}${index >= 0 && !post && o ? `<b>${index + 1}/${flows[o].length - 1}</b>` : ""}</header>
 <div class="scroll">${screen(c)}${s.notice ? p(s.notice) : ""}</div>
 ${post ? `<nav>${select("go", "☷ " + t("List", "Liste"), "list", step === "list")}${select("go", "••• " + t("More", "Mehr"), "more", step === "more")}</nav>` : ""}</div></section>`;
}

const metrics = [
  [5, 5, 7],
  [10, 10, 3],
  [10, 11, 3],
  [9, 9, 3],
  [10, 13, 3],
  [9, 8, 3],
];
function notes() {
  const headings = t(
    [
      "Path",
      "Screens to list",
      "Taps to list",
      "Max decisions / screen",
      "Time to value¹",
      "Paywall after",
      "Overflow 150%",
    ],
    [
      "Weg",
      "Ansichten bis Liste",
      "Tipps bis Liste",
      "Max. Entscheidungen",
      "Zeit bis Liste¹",
      "Angebot nach",
      "Überlauf 150 %",
    ],
  );
  const after = t(
    [
      "Invite",
      "Staples recap",
      "Dinner recap",
      "Handoff recap",
      "Route recap",
      "Import recap",
    ],
    ["Einladung", "Vorratsübersicht", "Gericht", "Übergabe", "Route", "Import"],
  );
  const questions = t(
    [
      "What counts as success? Start with a second shop on the same list within seven days.",
      "Which dinner comes first? Start with tomato pasta and offer toast as an alternative.",
      "What if everything is at home? Keep the empty list editable.",
      "How many stores? Allow one to three and follow tap order.",
      "How long should setup take? Show actual changes and cap the demo at 1.8 seconds.",
      "Which answers can we keep? Ask once and discard preferences by default.",
      "When do we show prices? After a list preview, only on request.",
      "When should we ask for an account? Offer backup on the list and require sign-in for live sharing.",
    ],
    [
      "Was zählt als Erfolg? Ein zweiter Einkauf mit derselben Liste innerhalb von sieben Tagen.",
      "Welches Gericht zuerst? Tomatenpasta, alternativ Toast.",
      "Alles vorrätig? Die leere Liste bleibt bearbeitbar.",
      "Wie viele Läden? Ein bis drei, in der gewählten Reihenfolge.",
      "Wie lange dauert der Aufbau? Änderungen zeigen und die Demo auf 1,8 Sekunden begrenzen.",
      "Welche Antworten dürfen bleiben? Einmal fragen und standardmäßig verwerfen.",
      "Wann zeigen wir Preise? Nach der Vorschau und nur auf Wunsch.",
      "Wann brauchen wir ein Konto? Sicherung auf der Liste anbieten und Anmeldung zum Live-Teilen verlangen.",
    ],
  );
  return `<section class="panel"><h2>${t("Compare the paths", "Wege im Vergleich")}</h2><table><thead><tr>${headings.map((x) => "<th>" + x + "</th>").join("")}</tr></thead><tbody>${metrics.map(([screens, taps, max], i) => `<tr class="${i === 2 ? "best" : ""}">${[i ? "OB" + i : t("Today", "Heute"), screens, taps, max, (screens * 2 + taps * 1.5 + (i === 2 ? 1.8 : i ? 1.2 : 0)).toFixed(1) + " s", after[i], 0].map((x, j) => `<td data-label="${headings[j]}">${x}</td>`).join("")}</tr>`).join("")}</tbody></table>
 <p class="muted">${t("¹ Scripted free path through prices to the List tab, including both endpoints. Estimate: 2 s per screen + 1.5 s per tap + setup. No typing or scrolling time. Today starts in the draft editor. Its seven decision groups are name, stores, starters, manual entry, privacy, continue and join. New paths peak at plan, purchase or free, and restore. Overflow counts screens with clipped content. Vertical scrolling is allowed.", "¹ Gemessener kostenloser Weg über die Preise zum Tab Liste, einschließlich Start und Ziel. Geschätzt mit 2 s je Ansicht, 1,5 s je Tipp plus Aufbau, ohne Tippen von Text oder Scrollen. Heute beginnt im Entwurf mit sieben Gruppen: Name, Läden, Vorschläge, Eingabe, Datenschutz, Weiter und Beitreten. Danach maximal drei Gruppen: Tarif, Kauf oder kostenlose Nutzung und Wiederherstellung. Überlauf zählt abgeschnittene Ansichten. Vertikales Scrollen ist möglich.")}</p></section>
 <section class="panel"><h2>${t("Recommendation", "Empfehlung")} · OB2</h2><p>${t("Removing two pantry staples turns dinner into a shorter list in front of you. That visible change gives the assistant offer a concrete purpose.", "Zwei Vorräte zu streichen verkürzt die Liste sichtbar. So wird klar, wobei der Assistent später helfen kann.")}</p>
 <h2>${t("Runner-up", "Zweite Wahl")} · OB1</h2><p>${t("One item works even when dinner is undecided. Use it as the speed control in testing.", "Ein Artikel reicht auch ohne Essensplan. Diese Variante dient im Test als Vergleich für die Geschwindigkeit.")}</p></section>
 <section class="panel"><h2>${t("Open questions & defaults", "Offene Fragen und Vorschläge")}</h2>${questions.map((x, i) => `<p><b>OB-Q${i + 1}</b> · ${x}</p>`).join("")}</section>`;
}

const root = document.documentElement,
  main = document.querySelector("main");
const params = new URLSearchParams(location.search);
const options = ["today", "ob1", "ob2", "ob3", "ob4", "ob5"];
let o = options.includes(params.get("o"))
  ? options.indexOf(params.get("o"))
  : 2;
let de = params.get("lang") === "de",
  dark = params.get("theme") !== "light",
  big = params.get("text") === "150";
const t = (en, ger) => (de ? ger : en);
const flows = [
  "today account invite pay list",
  "entry item staples store home labor consent bridge pay list",
  "entry meal subtract labor store home consent bridge pay list",
  "entry partner shared labor consent handoff bridge pay list",
  "entry stores pack labor friction home consent bridge pay list",
  "entry paste review labor home consent bridge pay list",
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
    signed: false,
    dismiss: false,
    phase: 0,
  };
  historySteps = [];
  step = flows[o][0];
}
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
  step = key;
  render();
}
function go(key) {
  historySteps.push(step);
  step = key;
  if (key === "labor") s.phase = 0;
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
  const labels = t(
    "Today|Entry|First item|Staples|Store|Household|Meal|At home|Who shops?|Shared items|Stores|First stop|Friction|Paste|Review|Labor|Consent|Handoff|Premium|Paywall|List prompt|More menu|Join by code|Account|Invite",
    "Heute|Start|Erster Artikel|Vorräte|Laden|Haushalt|Gericht|Schon da|Wer kauft ein?|Gemeinsame Artikel|Läden|Erster Laden|Hürden|Einfügen|Prüfen|Aufbau|Einwilligung|Übergabe|Premium|Preise|Listenhinweis|Mehr|Code eingeben|Konto|Einladen",
  ).split("|");
  const keys =
    "today entry item staples store home meal subtract partner shared stores pack friction paste review labor consent handoff bridge pay list more join account invite".split(
      " ",
    );
  const url = new URL(location.href);
  url.search = new URLSearchParams({
    o: options[o],
    lang: root.lang,
    theme: root.dataset.theme,
    text: big ? 150 : 100,
    step,
  });
  history.replaceState(null, "", url);
  main.innerHTML = `<header class="ak-hero"><p class="ak-kicker"><a href="../../">← ${t("Prototype rounds", "Prototyprunden")}</a> / Snacklist · OB1–OB5</p>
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
 )}</section>
 <div class="stage"><aside><div class="options">${names.map((name, i) => `<button data-act="option" data-value="${i}" aria-pressed="${i === o}"><b>${i ? "OB" + i : "●"}</b><strong>${name}</strong>${i === 2 ? "<small>" + t("Recommended", "Empfohlen") + "</small>" : ""}</button>`).join("")}</div>
 <div class="panel">${pills(
   t("Jump to", "Direkt zu"),
   "jump",
   [...flows[o], "more", "join"].map((k) => [k, labels[keys.indexOf(k)]]),
   step,
 )}
 <p class="muted">${t("Jumping loads a sample. All purchases, sign-ins and sharing are simulated. Use mock data only.", "Sprünge laden Beispieldaten. Käufe, Anmeldung und Teilen sind simuliert. Bitte nur Testdaten verwenden.")}</p></div>
 </aside>${phone()}</div>${notes()}`;
  main.querySelector(".scroll").scrollTop = top || 0;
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
if ([...flows[o], "join", "more"].includes(initial)) jump(initial);
else render();
