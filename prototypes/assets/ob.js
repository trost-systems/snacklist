const copy={"en":{"flatFirst":"Your first list","listMain":"Shopping list","marketNameStores":"Name and stores","marketLocalDraft":"Only on this device","marketLocalInfo":"Your list starts private. Share it whenever you like.","marketStartEmpty":"Start with an empty list","joinWithCode":"Join with a code","addFieldHint":"What do you need?","onboardingNext":"Continue","done":"Done","premiumBuyYearly":"Subscribe yearly · {price}","premiumBuyMonthly":"Subscribe monthly · {price}","premiumBuyLifetime":"Buy Lifetime · {price}","premiumBuyAnyway":"Buy anyway","premiumRenewal":"Renews automatically every year until you cancel. You can cancel at any time in your app store; Premium then stays active until the end of the paid year.","premiumMonthlyRenewal":"{price} per month. Renews automatically every month until you cancel. You can cancel at any time in your app store; Premium then stays active until the end of the paid month.","premiumLifetimeWhileYearlySubscriber":"You already have a subscription. It keeps running and being billed after the one-time purchase until it is cancelled; the rest of the paid period isn't refunded automatically. You can cancel it in [Manage subscription]. Snacklist can't cancel it.","premiumBillingTitle":"Subscription","cancel":"Cancel"},"de":{"flatFirst":"Deine erste Liste","listMain":"Einkaufsliste","marketNameStores":"Name und Läden","marketLocalDraft":"Nur auf diesem Gerät","marketLocalInfo":"Deine Liste ist privat, bis du sie teilst.","marketStartEmpty":"Mit leerer Liste starten","joinWithCode":"Mit Code beitreten","addFieldHint":"Was brauchst du?","onboardingNext":"Weiter","done":"Fertig","premiumBuyYearly":"Jährlich abschließen · {price}","premiumBuyMonthly":"Monatlich abonnieren · {price}","premiumBuyLifetime":"Lifetime kaufen · {price}","premiumBuyAnyway":"Trotzdem kaufen","premiumRenewal":"Verlängert sich jedes Jahr automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Jahres aktiv.","premiumMonthlyRenewal":"{price} pro Monat. Verlängert sich jeden Monat automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Monats aktiv.","premiumLifetimeWhileYearlySubscriber":"Du hast schon ein Abo. Es läuft nach dem Einmalkauf weiter und wird weiter abgerechnet, bis es gekündigt wird; der restliche bezahlte Zeitraum wird nicht automatisch erstattet. Du kannst es unter [Abo verwalten] kündigen. Snacklist kann das Abo nicht kündigen.","premiumBillingTitle":"Abo","cancel":"Abbrechen"}};
const cents=[2499,399,14999];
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

function handleWinner(act, v) {
  switch (act) {
    case "groceries":
      s.moves = null;
      s.meal = null;
      s.home = [];
      s.items = [];
      next();
      break;
    case "chooseStore":
      s.moving = s.moving === s.items[+v] ? null : s.items[+v];
      render(true);
      main.querySelector(`[data-act="chooseStore"][data-value="${v}"]`).focus();
      break;
    case "move": {
      const [item, store] = v.split(":").map(Number);
      (s.moves ??= new Map()).set(s.items[item], s.stops[store]);
      s.moving = null;
      render(true);
      main
        .querySelector(`[data-act="chooseStore"][data-value="${item}"]`)
        .focus();
      break;
    }
    case "remember":
      saveSetup(v === "yes");
      render(true);
      break;
    case "clear":
      saveSetup(false);
      render(true);
      break;
    case "cancel":
      s.confirming = false;
      render();
      break;
    case "shop":
      if (v) toggle(s.stores, v);
      render(true);
      break;
    case "household":
      s.household = v;
      render(true);
      break;
    case "buy":
      if (s.plan === 2 && s.billed && !s.confirming) {
        s.confirming = true;
        render();
        break;
      }
      s.confirming = false;
    // Fall through to discard setup answers when leaving onboarding.
    case "restore":
    case "go":
      if (act === "go" && v !== "list") return false;
      if (step !== "list") s.edit = false;
      s.remember = null;
      s.household = null;
      s.home = [];
      s.stops ??= [...s.stores];
      s.stores = [];
      s.meal = null;
      return false;
    case "add":
    case "remove":
      if (act === "remove") s.moves?.delete(s.items[+v]);
      if (step === "preview") s.previewEdited = true;
      return false;
    case "meal":
      s.moves = null;
    // Fall through to reset the recipe edits.
    case "subtract":
      s.previewEdited = false;
      return false;
    case "next":
      if (step !== "preview") return false;
      next();
      break;
    case "manage":
      s.manage = !s.manage;
      render(true);
      break;
    case "shareText":
      s.share = !s.share;
      render(true);
      break;
    case "back":
      if (s.confirming) {
        s.confirming = false;
        render();
        break;
      }
      if (historySteps.at(-1) === "labor") {
        historySteps.pop();
        s.remember = null;
      }
      return false;
    default:
      return false;
  }
  return true;
}
const preferenceKey = "snacklist.obw.preferences";
function hasPreferences() {
  try {
    return !!localStorage.getItem(preferenceKey);
  } catch {
    return false;
  }
}
function saveSetup(save) {
  try {
    if (save) {
      const answers = { stores: [...s.stores], household: s.household };
      if (s.meal != null)
        answers.starterMeal = ["tomatoPasta", "avocadoToast"][s.meal];
      localStorage.setItem(preferenceKey, JSON.stringify(answers));
    } else localStorage.removeItem(preferenceKey);
    s.remember = save;
    s.notice = "";
  } catch {
    s.notice = t(
      "Could not change saved preferences on this device.",
      "Gespeicherte Einstellungen auf diesem Gerät konnten nicht geändert werden.",
    );
  }
}
// Rebuild from the selected ingredients and stops, then open the editor automatically.
function runSetup() {
  timer = setTimeout(() => {
    if (s.phase === 0 && s.meal != null && !s.previewEdited)
      s.items = recipe().filter((x) => !s.home.includes(x));
    if (s.phase === 1) {
      s.stops = [...s.stores];
      s.moving = null;
    }
    if (++s.phase === 3) {
      return next();
    }
    render(true);
  }, [450, 450, 500][s.phase]);
}
function setupProgress() {
  const tasks = [
    s.home.length && !s.previewEdited
      ? t(
          `Removing ${s.home.length} pantry item${s.home.length === 1 ? "" : "s"}`,
          `${s.home.length} ${s.home.length === 1 ? "Vorrat" : "Vorräte"} streichen`,
        )
      : t(
          `Preparing ${s.items.length} item${s.items.length === 1 ? "" : "s"}`,
          `${s.items.length} Artikel vorbereiten`,
        ),
    s.stores.length
      ? t("Grouping items under ", "Artikel zuordnen zu ") +
        s.stores.map(esc).join(" & ")
      : t("No store selected", "Kein Laden ausgewählt"),
    t("Setting up your editable list", "Bearbeitbare Liste erstellen"),
  ];
  return (
    img("bag", "art") +
    h(t("Your shopping list", "Deine Einkaufsliste")) +
    tasks
      .slice(0, s.phase + 1)
      .map((x, i) => p(`${i + 1}. ${x}${i < s.phase ? " ✓" : "…"}`))
      .join("")
  );
}
function assignStores(stops) {
  if (!stops.length) return;
  const drugstore = /^(dm|rossmann|müller|boots|walgreens|cvs)\b/i;
  const household =
    /\b(toothpaste|zahnpasta|soap|seife|shampoo|detergent|waschmittel|toilet paper|toilettenpapier|dish soap|spülmittel|cleaner|reiniger)\b/i;
  const groceries = stops.filter((x) => !drugstore.test(x));
  const pharmacies = stops.filter((x) => drugstore.test(x));
  s.assignments = new Map();
  for (const item of s.items) {
    const moved = s.moves?.get(item);
    const preferred =
      item === "paste" || household.test(item) ? pharmacies : groceries;
    s.assignments.set(
      item,
      stops.includes(moved) ? moved : (preferred[0] ?? stops[0]),
    );
  }
}
function groupedRows(edit) {
  const stops = (s.stops ??= [...s.stores]);
  if (!stops.length) return rows(edit);
  assignStores(stops);
  return stops
    .map((store) => {
      const content = s.items
        .filter((item) => s.assignments.get(item) === store)
        .map((item) => {
          const row = rows(edit, [item]);
          if (stops.length === 1) return row;
          const label = t("Move to store", "Zu einem Laden verschieben");
          const index = s.items.indexOf(item);
          const open = s.moving === item;
          const trigger = btn(
            "chooseStore",
            label,
            index,
            "link",
            `aria-expanded="${open}" aria-label="${label} · ${name(item)}"`,
          );
          const chips = open
            ? stops
                .map((x, i) =>
                  select("move", esc(x), index + ":" + i, x === store),
                )
                .join("")
            : "";
          return `<div class="store-item">${row}${trigger}${open ? `<div class="store-options" role="group" aria-label="${label} · ${name(item)}">${chips}</div>` : ""}</div>`;
        })
        .join("");
      return `<section class="store-group"><h4>${esc(store)}</h4>${content || p(t("No items yet", "Noch keine Artikel"))}</section>`;
    })
    .join("");
}
const sharing = () =>
  p(
    t(
      "A text copy won’t update. Sign in to edit a live list together.",
      "Eine Textkopie bleibt unverändert. Melde dich an, um eine Live-Liste gemeinsam zu bearbeiten.",
    ),
  );
const legacyConnect = () =>
  t(
    "Use a compatible AI assistant or the Snacklist API to access your list where available. External AI is separate and optional. To connect an assistant, sign in and approve access. Check that your assistant’s plan supports list updates.",
    "Wo verfügbar, kannst du über einen kompatiblen KI-Assistenten oder die Snacklist-API auf deine Liste zugreifen. Externe KI ist separat und freiwillig. Um einen Assistenten zu verbinden, melde dich an und erlaube den Zugriff. Prüfe, ob dein KI-Tarif Listenänderungen unterstützt.",
  );
const connect = () =>
  t(
    "With Premium, you can ask Claude to add groceries to your list. Sign in to Snacklist and allow access to connect Claude. External AI is separate and optional.",
    "Mit Premium kannst du Claude bitten, Artikel auf deine Liste zu setzen. Melde dich bei Snacklist an und erlaube den Zugriff, um Claude zu verbinden. Externe KI ist separat und freiwillig.",
  );
const trust = () =>
  p(
    t(
      "Your list stays free. No account needed to try it.",
      "Deine Liste bleibt kostenlos. Zum Ausprobieren brauchst du kein Konto.",
    ),
  );
// origin/main 4646a805 scripts/iap/product.ts. Historical and illustrative amounts
// are marked per plan. See LEGAL-COPY.md for provenance.
const storePrices = {
  DE: { amounts: cents, examples: [] },
  US: { amounts: [2499, 399, 14999], examples: [] },
  GB: { amounts: [899, 349, 2499], examples: [0, 1, 2] },
  AU: { amounts: [3999, 699, 22999], examples: [0, 2] },
};
function price(index, equivalent = false) {
  if (!winner()) return euro(cents[index]);
  const code = storefront();
  const amount = storePrices[code].amounts[index];
  const value = equivalent ? Math.round(amount / 12) : amount;
  if (code === "DE") return euro(value);
  return { US: "$", GB: "£", AU: "A$" }[code] + (value / 100).toFixed(2);
}
const examplePrice = (i) =>
  winner() && storePrices[storefront()].examples.includes(i)
    ? " · " + t("Example price", "Beispielpreis")
    : "";
function reassurance() {
  const note = t(
    "No account needed. Without sign-in, your list stays only on this device. Restore purchases with your Apple or Google account, or sign in later to back up the list.",
    "Kein Konto nötig. Ohne Anmeldung bleibt deine Liste nur auf diesem Gerät. Käufe wiederherstellen geht mit deinem Apple- oder Google-Konto. Melde dich später an, um die Liste zu sichern. Alle Preise inkl. MwSt.",
  );
  return `<section class="recovery">${p(note)}${restore()}</section>`;
}
function lifetimeWarning(c) {
  const warning = c.premiumLifetimeWhileYearlySubscriber.replace(
    /\[([^\]]+)\]/,
    (_, label) => btn("manage", label, "", "link"),
  );
  return (
    h(c.premiumBillingTitle) +
    p(warning) +
    managementHelp() +
    btn("cancel", c.cancel) +
    primary(c.premiumBuyAnyway, "buy")
  );
}
const signBackup = () =>
  t(
    "Sign in to back up & sync",
    "Anmelden und Liste auf allen Geräten sichern",
  );
function subscription() {
  if (s.paid == null)
    return `<section class="summary upgrade">${primary(t("Upgrade to Premium", "Auf Premium upgraden"), "go", "pay")}${p(connect())}</section>`;
  const result =
    "<h4>" +
    t("Premium active", "Premium aktiv") +
    "</h4>" +
    p(plans()[s.paid]);
  if (s.paid === 2 && !s.billed)
    return result + p(t("No renewal.", "Keine Verlängerung."));
  const date = new Date();
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + (s.paid === 0 ? 12 : 1));
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  date.setDate(Math.min(day, end.getDate()));
  return (
    result +
    (s.paid === 2
      ? p(
          t(
            "Your previous subscription keeps billing until you cancel it.",
            "Dein bisheriges Abo wird bis zur Kündigung weiter abgerechnet.",
          ),
        )
      : p(
          t("Renews on ", "Verlängert sich am ") +
            date.toLocaleDateString(de ? "de-DE" : "en-US", {
              dateStyle: "long",
            }),
        )) +
    btn(
      "manage",
      t(
        "Manage or cancel in App Store / Google Play",
        "Im App Store / bei Google Play verwalten oder kündigen",
      ),
    ) +
    managementHelp()
  );
}
function managementHelp() {
  return s.manage
    ? p(
        t(
          "Demo only. Open Subscriptions in your store profile and choose Snacklist to change or cancel your plan.",
          "Nur Demo. Öffne in deinem Store-Profil die Abos und wähle Snacklist zum Ändern oder Kündigen.",
        ),
      )
    : "";
}
function winnerScreen(c) {
  const add = field("add", c.addFieldHint, t("+ Add", "+ Hinzufügen"));

  const regional = t(
    ["Trader Joe's", "Costco", "Walmart", "Tesco", "Aldi"],
    ["Aldi", "REWE", "Edeka", "Lidl", "dm"],
  );
  switch (step) {
    case "entry":
      return (
        h(t("Start your list", "Starte deine Liste")) +
        trust() +
        `<section class="meal-card"><h4>${t("Plan a dinner", "Ein Gericht planen")}</h4>
 ${btn("meal", img("pasta") + t("Tomato pasta", "Tomatenpasta"), 0)}
 ${btn("meal", img("bread") + t("Avocado toast", "Avocadotoast"), 1)}</section>` +
        btn(
          "groceries",
          img("bag") + t("Start with groceries", "Direkt Artikel wählen"),
        ) +
        btn(
          "go",
          t("Join a shared list with a code", "Mit Einladungscode beitreten"),
          "join",
          "secondary",
        ) +
        sharing()
      );
    case "ingredients":
      if (s.meal != null)
        return (
          h(t("Already at home?", "Schon zu Hause?")) +
          p(
            t(
              "Tap to cross off. Tap again to undo.",
              "Zum Streichen antippen. Nochmals tippen macht es rückgängig.",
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
          primary(c.onboardingNext)
        );
      return (
        h(t("What do you need?", "Was brauchst du?")) +
        chips([...staples, "paste"]) +
        add +
        summary() +
        primary(c.onboardingNext, "next", "", !s.items.length)
      );
    case "setup":
      return (
        h(t("Where do you shop?", "Wo kaufst du ein?")) +
        '<div class="store-options">' +
        [...new Set([...regional, ...s.stores])]
          .map((x) => select("shop", esc(x), x, s.stores.includes(x)))
          .join("") +
        "</div>" +
        '<label for="own-store">' +
        t("Other store", "Anderer Laden") +
        "</label>" +
        field(
          "shop",
          t("Store name", "Ladenname"),
          t("Add store", "Laden hinzufügen"),
        ).replace("<input", '<input id="own-store"') +
        "<h4>" +
        t("Who shops?", "Wer kauft ein?") +
        "</h4>" +
        [
          t("Just me", "Nur ich"),
          t("With partner or family", "Mit Partner oder Familie"),
        ]
          .map((x, i) => select("household", x, i, s.household === String(i)))
          .join("") +
        (s.household === "1" ? sharing() : "") +
        primary(c.onboardingNext, "next", "", s.household == null)
      );
    case "labor":
      return setupProgress();
    case "preview":
      return (
        h(t("Your list", "Deine Liste")) +
        groupedRows(true) +
        add +
        `<section class="remember">${p(t("Save your stores, who shops and any starter meal on this device for better suggestions next time? Optional. Clear them in More anytime without changing your list.", "Läden, wer einkauft und ggf. das gewählte Gericht für bessere Vorschläge beim nächsten Mal auf diesem Gerät speichern? Freiwillig. Unter Mehr kannst du die Einstellungen jederzeit löschen. Deine Liste bleibt erhalten."))}
        <div>${select("remember", t("Save", "Speichern"), "yes", s.remember === true)}${select("remember", t("Don’t save", "Nicht speichern"), "no", s.remember === false)}</div></section>` +
        primary(
          t("See optional Premium plans", "Optionale Premium-Angebote ansehen"),
        ) +
        free()
      );
    case "pay":
      return paywall();
    case "success":
      return (
        img("pickle", "art") +
        h(t("Snacklist Premium is active!", "Snacklist Premium ist aktiv!")) +
        p(plans()[s.paid]) +
        p(connect()) +
        p(
          t(
            "On a new phone, use Restore purchases with the same Apple / Google account.",
            "Auf einem neuen Gerät kannst du mit demselben Apple-/Google-Konto deine Käufe wiederherstellen.",
          ),
        ) +
        primary(t("Go to my list", "Zu meiner Liste"), "go", "list") +
        (s.signed ? "" : btn("sign", signBackup(), "list"))
      );
    case "list":
      return (
        h(esc(s.title || c.listMain)) +
        add +
        btn(
          "edit",
          s.edit ? c.done : t("Edit list", "Liste bearbeiten"),
          "",
          "link",
        ) +
        groupedRows(!!s.edit) +
        btn("shareText", t("Share as text", "Als Text teilen")) +
        (s.share
          ? p(
              t("Preview only · ", "Nur Vorschau · ") +
                s.items.map(name).join(", "),
            )
          : "") +
        (!s.signed && !s.dismiss
          ? `<section class="summary">${sharing()}${btn("sign", t("Sign in", "Anmelden"), "list", "link")}${btn("dismiss", t("Later", "Später"), "", "link")}</section>`
          : "")
      );
    case "more":
      return (
        h(t("More", "Mehr")) +
        subscription() +
        restore() +
        (s.signed
          ? p(t("Signed in", "Angemeldet"))
          : btn("sign", signBackup(), "more")) +
        (hasPreferences()
          ? p(
              t(
                "Setup saved on this device",
                "Auswahl auf diesem Gerät gespeichert",
              ),
            ) +
            btn(
              "clear",
              t(
                "Clear saved preferences",
                "Gespeicherte Einstellungen löschen",
              ),
            )
          : p(t("Setup not saved", "Auswahl nicht gespeichert"))) +
        btn("restart", t("Restart demo", "Demo neu starten"))
      );
  }
}

const metrics = [
  [5, 5, 7],
  [10, 10, 3],
  [10, 11, 3],
  [9, 9, 3],
  [10, 13, 3],
  [9, 8, 3],
  [7, 9, 3],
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
      "Editable list",
    ],
    [
      "Einladung",
      "Vorratsübersicht",
      "Gericht",
      "Übergabe",
      "Route",
      "Import",
      "Bearbeitbare Liste",
    ],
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
  return `<section class="panel"><h2>${t("Compare the paths", "Wege im Vergleich")}</h2><table><thead><tr>${headings.map((x) => "<th>" + x + "</th>").join("")}</tr></thead><tbody>${metrics.map(([screens, taps, max], i) => `<tr class="${i === 6 ? "best" : ""}">${[i === 6 ? "OB-W" : i ? "OB" + i : t("Today", "Heute"), screens, taps, max, (screens * 2 + taps * 1.5 + (i === 6 ? 1.4 : i === 2 ? 1.8 : i ? 1.2 : 0)).toFixed(1) + " s", after[i], 0].map((x, j) => `<td data-label="${headings[j]}">${x}</td>`).join("")}</tr>`).join("")}</tbody></table>
 <p class="muted">${t("¹ Scripted free path through prices to the List tab, including both endpoints. Estimate: 2 s per screen + 1.5 s per tap + setup. No typing or scrolling time. Today starts in the draft editor. Its seven decision groups are name, stores, starters, manual entry, privacy, continue and join. New paths peak at plan, purchase or free, and restore. Overflow counts screens with clipped content. Vertical scrolling is allowed.", "¹ Gemessener kostenloser Weg über die Preise zum Tab Liste, einschließlich Start und Ziel. Geschätzt mit 2 s je Ansicht, 1,5 s je Tipp plus Aufbau, ohne Tippen von Text oder Scrollen. Heute beginnt im Entwurf mit sieben Gruppen: Name, Läden, Vorschläge, Eingabe, Datenschutz, Weiter und Beitreten. Danach maximal drei Gruppen: Tarif, Kauf oder kostenlose Nutzung und Wiederherstellung. Überlauf zählt abgeschnittene Ansichten. Vertikales Scrollen ist möglich.")}</p></section>
 <section class="panel"><h2>${t("Recommendation", "Empfehlung")} · OB-W</h2><p>${t("Start with dinner or groceries. Edit the list before choosing whether to connect an assistant. The comparison uses tomato pasta, two items at home and one store.", "Mit einem Gericht oder Artikeln starten. Erst die Liste bearbeiten, dann über den Assistenten entscheiden. Der Vergleich nutzt Tomatenpasta, zwei Vorräte und einen Laden.")}</p>
 <h2>OB2</h2><p>${t("Removing two pantry staples turns dinner into a shorter list in front of you. That visible change gives the assistant offer a concrete purpose.", "Zwei Vorräte zu streichen verkürzt die Liste sichtbar. So wird klar, wobei der Assistent später helfen kann.")}</p>
 <h2>${t("Runner-up", "Zweite Wahl")} · OB1</h2><p>${t("One item works even when dinner is undecided. Use it as the speed control in testing.", "Ein Artikel reicht auch ohne Essensplan. Diese Variante dient im Test als Vergleich für die Geschwindigkeit.")}</p></section>
 <section class="panel"><h2>${t("Open questions & defaults", "Offene Fragen und Vorschläge")}</h2>${questions.map((x, i) => `<p><b>OB-Q${i + 1}</b> · ${x}</p>`).join("")}</section>`;
}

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
