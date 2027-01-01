function handleWinner(act, v) {
  switch (act) {
    case "groceries":
      s.meal = null;
      s.home = [];
      s.items = [];
      next();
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
      if (step === "preview") s.previewEdited = true;
      return false;
    case "meal":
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
    if (s.phase === 1) s.stops = [...s.stores];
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
          `Removing ${s.home.length} already at home`,
          `${s.home.length} Vorräte streichen`,
        )
      : count(),
    s.stores.length
      ? t("Setting up ", "Läden einrichten · ") + s.stores.map(esc).join(" & ")
      : t("No store selected", "Kein Laden ausgewählt"),
    t("Building your editable list", "Bearbeitbare Liste erstellen"),
  ];
  return (
    img("bag", "art") +
    h(t("Your shopping list", "Deine Einkaufsliste")) +
    tasks
      .slice(0, s.phase + 1)
      .map((x, i) => p((i < s.phase ? "✓ " : "… ") + x))
      .join("")
  );
}
function reassurance() {
  return `<section class="summary recovery">${t(
    "<strong>No account needed to buy.</strong> Your purchase is linked to your Apple / Google account — tap <b>Restore purchases</b> on a new phone anytime. Sign in later if you want to back up your list and sync across devices.",
    "<strong>Kein Konto zum Kaufen nötig.</strong> Dein Kauf ist mit deinem Apple-/Google-Konto verknüpft — auf einem neuen Gerät jederzeit per <b>Käufe wiederherstellen</b> abrufbar. Melde dich später an, um deine Liste zu sichern und auf mehreren Geräten zu nutzen.",
  )}${restore()}</section>`;
}
const planNames = () => [
  ...plans().slice(0, 2),
  t(
    "One-time payment (yours to keep) · $149.99",
    "Einmalig zahlen (dauerhaft) · 149,99 EUR",
  ),
];
function winnerOffer(details, legal, buy) {
  return (
    h(
      t(
        "Optional: Connect ChatGPT or Claude",
        "Optional: Mit ChatGPT oder Claude verbinden",
      ),
    ) +
    `<section class="summary"><strong>${t("“Add pasta & tomatoes to my Snacklist”", "„Setz Pasta & Tomaten auf meine Snacklist“")}</strong><br>→ ${t("appears straight on your shared list via MCP.", "landet direkt auf deiner Liste (per MCP).")}</section>` +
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
      "AI service sold separately.",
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
    primary(s.plan === 2 ? t("Buy once · $149.99", buy) : buy, "buy") +
    free()
  );
}
const backup = () =>
  t(
    "Back up list & keep it updated across devices",
    "Liste sichern & auf allen Geräten aktuell halten",
  );
const signBackup = () =>
  t(
    "Sign in to back up & sync",
    "Anmelden und Liste auf allen Geräten sichern",
  );
function subscription() {
  if (s.paid == null)
    return `<section class="summary upgrade">${primary(t("Upgrade to Premium", "Auf Premium upgraden"), "go", "pay")}${p(t("Connect ChatGPT or Claude", "ChatGPT oder Claude verbinden"))}</section>`;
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
  const add = field("add", c.addFieldHint);
  const stops = (s.stops ?? s.stores).map(esc).join(" · ");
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
        chips(staples) +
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
        t("+ Add my own store", "+ Eigenen Laden hinzufügen") +
        "</label>" +
        field("shop", t("Store name", "Ladenname")).replace(
          "<input",
          '<input id="own-store"',
        ) +
        "<h4>" +
        t("Who shops?", "Wer kauft ein?") +
        "</h4>" +
        [
          t("Just me", "Nur ich"),
          t("With partner or family", "Mit Partner oder Familie"),
        ]
          .map((x, i) => select("household", x, i, s.household === String(i)))
          .join("") +
        p(
          t(
            "Share as text right away, or sign in later for live sync",
            "Sofort als Text teilen oder später anmelden, damit alle Änderungen direkt sehen.",
          ),
        ) +
        primary(c.onboardingNext, "next", "", s.household == null)
      );
    case "labor":
      return setupProgress();
    case "preview":
      return (
        h(t("Your list", "Deine Liste")) +
        p(stops) +
        rows() +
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
        p(stops) +
        add +
        btn(
          "edit",
          s.edit ? c.done : t("Edit list", "Liste bearbeiten"),
          "",
          "link",
        ) +
        rows(!!s.edit) +
        btn("shareText", t("Share as text", "Als Text teilen")) +
        (s.share
          ? p(
              t("Preview only · ", "Nur Vorschau · ") +
                s.items.map(name).join(", "),
            )
          : "") +
        (!s.signed && !s.dismiss
          ? `<section class="summary">${backup()}${btn("sign", t("Sign in", "Anmelden"), "list", "link")}${btn("dismiss", t("Later", "Später"), "", "link")}</section>`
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
