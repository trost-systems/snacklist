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
