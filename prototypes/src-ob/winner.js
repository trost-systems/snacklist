function handleWinner(act, v) {
  switch (act) {
    case "groceries":
      s.moves = null;
      s.meal = null;
      s.home = [];
      s.items = [];
      next();
      break;
    case "move": {
      const item = s.items[+v];
      const stops = s.stops ?? s.stores;
      const index = stops.indexOf(itemStore(item, stops));
      (s.moves ??= new Map()).set(item, stops[(index + 1) % stops.length]);
      render(true);
      main.querySelector(`[data-act="move"][data-value="${v}"]`).focus();
      break;
    }
    case "shop":
      if (v) toggle(s.stores, v);
      render(true);
      break;
    case "household":
      s.household = v;
      render(true);
      break;
    case "buy":
    case "restore":
    case "go":
      if (act === "go" && v !== "list") return false;
      if (step !== "list") s.edit = false;
      if (step === "preview") saveSetup();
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
      if (step === "preview") {
        saveSetup();
      } else return false;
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
      if (historySteps.at(-1) === "labor") historySteps.pop();
      return false;
    default:
      return false;
  }
  return true;
}
function saveSetup() {
  s.preferences = s.remember
    ? { stores: [...s.stores], household: s.household }
    : null;
}
// Rebuild from the selected ingredients and stops, then open the editor automatically.
function runSetup() {
  timer = setTimeout(() => {
    if (s.phase === 0 && s.meal != null && !s.previewEdited)
      s.items = recipe().filter((x) => !s.home.includes(x));
    if (s.phase === 1) {
      s.stops = [...s.stores];
      s.assignments = new Map(
        s.items.map((item) => [item, defaultStore(item, s.stops)]),
      );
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
function itemStore(item, stops) {
  const moved = s.moves?.get(item);
  if (stops.includes(moved)) return moved;
  return s.assignments?.get(item) ?? defaultStore(item, stops);
}
function defaultStore(item, stops) {
  const drugstore = /^(dm|rossmann|müller|boots|walgreens|cvs)\b/i;
  const household =
    /\b(paste|toothpaste|zahnpasta|soap|seife|shampoo|detergent|waschmittel|toilet paper|toilettenpapier|dish soap|spülmittel)\b/i;
  const grocery = stops.find((store) => !drugstore.test(store)) ?? stops[0];
  return household.test(item)
    ? (stops.find((store) => drugstore.test(store)) ?? stops[1] ?? grocery)
    : grocery;
}
function groupedRows(edit) {
  const stops = s.stops ?? s.stores;
  if (!stops.length) return rows(edit);
  return stops
    .map((store, index) => {
      const items = s.items.filter((item) => itemStore(item, stops) === store);
      const nextStore = stops[(index + 1) % stops.length];
      const content = items
        .map((item) => {
          const row = rows(edit, [item]);
          if (stops.length === 1) return row;
          const label = t(
            `Move ${name(item)} to ${esc(nextStore)}`,
            `${name(item)} zu ${esc(nextStore)} verschieben`,
          );
          const pill = btn(
            "move",
            esc(store) + " ↻",
            s.items.indexOf(item),
            "store-pill",
            `aria-label="${label}" title="${label}"`,
          );
          return `<div class="store-item">${row}${pill}</div>`;
        })
        .join("");
      return `<section class="store-group"><h4>${esc(store)}</h4>${content || p(t("No items yet", "Noch keine Artikel"))}</section>`;
    })
    .join("");
}
const sharing = () =>
  p(
    t(
      "Share as text right away (free), or sign in anytime for a live list you both edit together.",
      "Sofort kostenlos als Text teilen — oder jederzeit anmelden für eine Live-Liste, die ihr gemeinsam bearbeitet.",
    ),
  );
const connect = () =>
  t(
    "Connect ChatGPT or Claude directly to your list",
    "ChatGPT oder Claude direkt mit deiner Liste verbinden",
  );
function reassurance() {
  const purchase = t(
    "<b>Purchase:</b> linked to your Apple / Google account — tap Restore purchases on a new phone anytime.",
    "<b>Kauf:</b> mit deinem Apple-/Google-Konto verknüpft — auf einem neuen Handy jederzeit über „Käufe wiederherstellen“ abrufbar.",
  );
  const list = s.signed
    ? t(
        "<b>List:</b> signed in for backup and sync.",
        "<b>Liste:</b> für Sicherung und Synchronisierung angemeldet.",
      )
    : t(
        "<b>List:</b> stays on this phone until you sign in to back it up.",
        "<b>Liste:</b> bleibt auf diesem Handy, bis du dich zum Sichern anmeldest.",
      );
  return `<section class="summary recovery"><strong>${t("No account needed to buy.", "Kein Konto zum Kaufen nötig.")}</strong><ul><li>${purchase}</li><li>${list}</li></ul>${restore()}</section>`;
}
const planNames = () =>
  t(
    ["$24.99 USD / year", "$3.99 USD / month", "$49.99 USD one-time"],
    [...plans().slice(0, 2), "Einmalig zahlen (dauerhaft) · 149,99 EUR"],
  );
function winnerOffer(details, legal, buy) {
  return (
    h(connect()) +
    `<section class="summary"><strong>${t("“Add pasta & tomatoes to my Snacklist”", "„Setz Pasta & Tomaten auf meine Snacklist“")}</strong> → ${t("appears straight on your list.", "landet direkt auf deiner Liste.")}</section>` +
    p(
      t(
        "Lists, stores, sharing, Siri & Alexa stay free — no ads.",
        "Listen, Läden, Teilen, Siri & Alexa bleiben dauerhaft kostenlos — ohne Werbung.",
      ),
    ) +
    p(
      t(
        "Your list stays private on Snacklist; an external AI assistant only sees it if you choose to connect one.",
        "Deine Liste bleibt privat bei Snacklist; ein externer KI-Assistent hat nur Zugriff, wenn du ihn selbst verbindest.",
      ),
    ) +
    "<h4>Snacklist Premium</h4><small>" +
    t(
      "AI service sold separately. Shown in USD; your App Store shows your local currency.",
      "KI-Dienst separat erhältlich. Preise inkl. MwSt.",
    ) +
    "</small>" +
    planNames()
      .map((x, i) =>
        select(
          "plan",
          `<span>${x}<small>${details[i]}</small></span>`,
          i,
          i === s.plan,
        ),
      )
      .join("") +
    reassurance() +
    '<small aria-live="polite">' +
    legal +
    "</small>" +
    primary(buy, "buy") +
    free()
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
    p(planNames()[s.paid]);
  if (s.paid === 2) return result + p(t("No renewal.", "Keine Verlängerung."));
  const date = new Date();
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + (s.paid === 0 ? 12 : 1));
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  date.setDate(Math.min(day, end.getDate()));
  return (
    result +
    p(
      t("Renews on ", "Verlängert sich am ") +
        date.toLocaleDateString(de ? "de-DE" : "en-US", { dateStyle: "long" }),
    ) +
    btn(
      "manage",
      t(
        "Manage or cancel in App Store / Google Play",
        "Im App Store / bei Google Play verwalten oder kündigen",
      ),
    ) +
    (s.manage
      ? p(
          t(
            "Demo only. Open Subscriptions in your store profile and choose Snacklist to change or cancel your plan.",
            "Nur Demo. Öffne in deinem Store-Profil die Abos und wähle Snacklist zum Ändern oder Kündigen.",
          ),
        )
      : "")
  );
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
        )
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
        `<label class="remember"><input id="remember" type="checkbox" ${s.remember ? "checked" : ""}>${t("Save store & household setup on this device for future suggestions (optional)", "Laden- & Haushaltsauswahl auf diesem Gerät für spätere Vorschläge merken (freiwillig)")}</label>` +
        p(
          t(
            "Declining keeps your full list.",
            "Ohne Speichern bleibt deine Liste komplett erhalten.",
          ),
        ) +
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
        p(
          t(
            "You can now connect ChatGPT or Claude to update your list.",
            "Du kannst jetzt ChatGPT oder Claude verbinden und so deine Liste ändern.",
          ),
        ) +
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
        reassurance() +
        (s.signed
          ? p(t("Signed in", "Angemeldet"))
          : btn("sign", signBackup(), "more")) +
        p(
          s.preferences
            ? t("Setup saved · demo", "Auswahl gespeichert · Demo")
            : t("Setup not saved", "Auswahl nicht gespeichert"),
        ) +
        btn("restart", t("Restart demo", "Demo neu starten"))
      );
  }
}
