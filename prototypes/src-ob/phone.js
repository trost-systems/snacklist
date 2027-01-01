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
const name = (x) =>
  winner() && x === "avocado"
    ? "Avocado"
    : Object.hasOwn(products, x)
      ? t(...products[x])
      : esc(x);
const img = (x, cls = "") =>
  `<img class="${cls}" alt="" src="../../synced/${x}.png">`;
const icon = (x) => img(Object.hasOwn(products, x) ? x : "bag");
const recipe = () =>
  winner()
    ? [
        ...(s.meal ? ["bread", "avocado"] : ["pasta", "tomatoes"]),
        "oil",
        "salt",
      ]
    : [
        ...(s.meal
          ? ["bread", "cheese", "eggs"]
          : ["pasta", "tomatoes", "basil"]),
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
  if (winner() && handleWinner(act, v)) return;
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
              starterMeal: s.meal,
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
      if (winner()) {
        historySteps = [];
        return go("success");
      }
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
function euro(amount) {
  return (amount / 100).toFixed(2).replace(".", ",") + " €";
}
function plans() {
  const names = t(
    ["Yearly", "Monthly", "Lifetime"],
    ["Jährlich", "Monatlich", "Lifetime"],
  );
  return names.map((label, i) => label + " · " + price(i) + examplePrice(i));
}
const restore = () =>
  btn("restore", t("Restore purchases", "Käufe wiederherstellen"), "", "link");
const free = () =>
  btn("go", t("Continue free", "Weiter kostenlos nutzen"), "list", "secondary");
function paywall() {
  const c = copy[t("en", "de")];
  const monthly = price(1);
  const equivalent = winner()
    ? price(0, true)
    : euro(Math.round(cents[0] / 12));
  const detail = t(
    `About ${equivalent} per month, billed yearly.`,
    `Rechnerisch rund ${equivalent} pro Monat, abgerechnet jährlich.`,
  );
  const legal = [
    c.premiumRenewal,
    c.premiumMonthlyRenewal.replace("{price}", monthly),
    t(
      "One-time payment. Does not renew.",
      "Einmalzahlung. Keine Verlängerung.",
    ),
  ][s.plan];
  const buy = [c.premiumBuyYearly, c.premiumBuyMonthly, c.premiumBuyLifetime][
    s.plan
  ].replace("{price}", price(s.plan));
  if (winner() && s.confirming) return lifetimeWarning(c);
  const limits =
    "<small class='limits'>" +
    t(
      "Up to 1,000 requests per account per day across assistants and API keys. Each assistant call counts. Resets at 00:00 UTC. Each API key allows 20 requests in a burst, refilling at 60 per minute. Create up to 50 items per request.",
      "Bis zu 1.000 Anfragen pro Konto und Tag für Assistenten und API-Schlüssel zusammen. Jeder Assistentenaufruf zählt. Neustart um 00:00 UTC. Pro API-Schlüssel 20 Anfragen direkt hintereinander, danach kommen 60 pro Minute hinzu. Pro Anfrage bis zu 50 Artikel anlegen.",
    ) +
    "</small>";
  const actions =
    '<small aria-live="polite" class="renewal">' +
    legal +
    "</small>" +
    primary(buy, "buy") +
    free();
  const tiles = plans()
    .map((x, i) =>
      select(
        "plan",
        i
          ? x
          : `<span>${winner() ? t("Yearly", "Jährlich") + ' <strong class="year-total">' + price(0) + "</strong>" + examplePrice(0) : '<strong class="year-total">' + x + "</strong>"}<small>${detail}</small></span>`,
        i,
        i === s.plan,
      ),
    )
    .join("");
  const included = p(
    t(
      "Lists, sharing, Siri and Alexa are free.",
      "Listen, Teilen, Siri und Alexa sind kostenlos.",
    ),
  );
  const title = h("Snacklist Premium");
  if (!winner())
    return (
      title +
      p(legacyConnect()) +
      included +
      "<small>" +
      t("German store prices", "Preise im deutschen Store") +
      "</small>" +
      tiles +
      limits +
      reassurance() +
      actions
    );
  const examples =
    storePrices[storefront()].examples.length > 1
      ? '<small class="examples">' +
        t(
          "Includes example prices. Plans may vary by store.",
          "Enthält Beispielpreise. Tarife können je nach Store variieren.",
        ) +
        "</small>"
      : "";
  return (
    title +
    p(connect()) +
    included +
    examples +
    tiles +
    actions +
    reassurance() +
    limits
  );
}
function screen(c) {
  if (winner() && step !== "join") return winnerScreen(c);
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
    !(winner() && ["success", "labor"].includes(step)) &&
    historySteps.length &&
    (step !== "bridge" || o === 3) &&
    step !== "handoff"
      ? btn("back", "‹", "", "back", 'aria-label="' + t("Back", "Zurück") + '"')
      : "";
  return `<section class="ak-phone" style="--ts:${big ? 1.5 : 1}"><div class="ak-phone-inner">
 <div class="ak-status">9:41<span class="ak-status-icons"><i class="ak-status-signal"></i><i class="ak-status-battery"></i></span></div>
 <header>${back}${img("sprig-full").replace('alt=""', 'alt="Snacklist"')}${index >= 0 && !post && o ? `<b>${index + 1}/${flows[o].length - 1}</b>` : ""}</header>
 <div class="scroll"${winner() ? " data-obw" : ""}>${screen(c)}${s.notice ? p(s.notice) : ""}</div>
 ${post ? `<nav>${select("go", "☷ " + t("List", "Liste"), "list", step === "list")}${select("go", "••• " + t("More", "Mehr"), "more", step === "more")}</nav>` : ""}</div></section>`;
}
