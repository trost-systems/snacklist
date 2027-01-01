function handleWinner(act, v) {
  switch (act) {
    case "partner":
      s.partner = !s.partner;
      render(true);
      main.querySelector("[data-act=partner]").focus();
      main.querySelector(".partner")?.scrollIntoView({ block: "nearest" });
      break;
    case "showList":
      next();
      break;
    case "sign":
      s.signed = true;
      if (step === "pay") {
        handle("go", "list");
        break;
      }
      return false;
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
      main
        .querySelector(".store-item .store-options")
        ?.scrollIntoView({ block: "nearest" });
      break;
    case "move": {
      const [item, store] = v.split(":").map(Number);
      (s.moves ??= new Map()).set(s.items[item], s.stops[store]);
      s.assignments = null;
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
      s.partner = false;
      s.household = v;
      render(true);
      main.querySelector(".sharing")?.scrollIntoView({ block: "nearest" });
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
      s.partner = false;
      s.removed = [];
      s.home = [];
      s.stops ??= [...s.stores];
      s.stores = [];
      s.meal = null;
      return false;
    case "add":
    case "remove":
      s.assignments = null;
      s.moving = null;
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
// Compute the actual preview before the first paint. The timer only gives
// shoppers a moment to see the result. Both exits use the same prepared list.
function prepareSetup() {
  s.removed = [];
  if (s.meal != null && !s.previewEdited) {
    const ingredients = recipe();
    s.removed = ingredients.filter((x) => s.home.includes(x));
    s.items = ingredients.filter((x) => !s.home.includes(x));
  }
  s.stops = [...s.stores];
  s.moving = null;
  assignStores(s.stops);
}
function runSetup() {
  timer = setTimeout(next, 900);
}
function setupProgress() {
  const removed = s.removed.length
    ? p(
        t("Already at home", "Schon zu Hause") +
          " · <s>" +
          s.removed.map(name).join(", ") +
          "</s>",
      )
    : "";
  const groups = s.stops
    .map((store) => {
      const items = s.items.filter((item) => s.assignments.get(item) === store);
      return items.length
        ? p(
            "<strong>" +
              esc(store) +
              "</strong> · " +
              items.map(name).join(", "),
          )
        : "";
    })
    .join("");
  return (
    h(t("Your shopping list", "Deine Einkaufsliste")) +
    primary(t("Show my list", "Meine Liste anzeigen"), "showList") +
    removed +
    (groups || summary())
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
  if (!s.assignments) assignStores(stops);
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
            open
              ? t("Choose a store for ", "Laden wählen für ") + name(item)
              : label,
            index,
            "link",
            `aria-expanded="${open}" ${open ? "" : `aria-label="${label} · ${name(item)}"`}`,
          );
          const chips = open
            ? stops
                .map((x, i) =>
                  select(
                    "move",
                    (x === store ? "✓ " : "") + esc(x),
                    index + ":" + i,
                    x === store,
                  ),
                )
                .join("")
            : "";
          return `<div class="store-item">${row}${trigger}${open ? `<div class="store-options" role="group" aria-label="${label} · ${name(item)}">${chips}</div>` : ""}</div>`;
        })
        .join("");
      return `<section class="store-group"><h4>${esc(store)}</h4>${content || (s.items.length ? p(t("Use “Move to store” on an item to put it here.", "Wähle beim Artikel „Zu einem Laden verschieben“, um ihn hier einzuordnen.")) : p(t("No items yet", "Noch keine Artikel")))}</section>`;
    })
    .join("");
}
function sharing() {
  const item =
    ["bread", "milk", "eggs", "banana"].find((x) => !s.items.includes(x)) ??
    t("Pears", "Birnen");
  return `<section class="summary sharing">${p(t("Share a copy as text, or sign in and invite someone by link or code for a free live list.", "Teile eine Kopie als Text oder melde dich an und lade jemanden per Link oder Code zur kostenlosen Live-Liste ein."))}
  ${btn("partner", t("Preview live sharing", "Live-Teilen ansehen"), "", "link", `aria-expanded="${!!s.partner}"`)}
  ${s.partner ? `<div class="partner" role="status"><small>${t("Preview · Alex added", "Vorschau · Alex hat hinzugefügt")}</small><div>＋ ${name(item)}</div></div>` : ""}</section>`;
}
const legacyConnect = () =>
  t(
    "Use a compatible AI assistant or the Snacklist API to access your list where available. External AI is separate and optional. To connect an assistant, sign in and approve access. Check that your assistant’s plan supports list updates.",
    "Wo verfügbar, kannst du über einen kompatiblen KI-Assistenten oder die Snacklist-API auf deine Liste zugreifen. Externe KI ist separat und freiwillig. Um einen Assistenten zu verbinden, melde dich an und erlaube den Zugriff. Prüfe, ob dein KI-Tarif Listenänderungen unterstützt.",
  );
const connect = () =>
  t(
    "With Premium you can connect Claude, an optional external AI service. Sign in to Snacklist to approve which lists Claude can read and edit. You can disconnect it under Connected apps.",
    "Mit Premium kannst du Claude verbinden, einen optionalen externen KI-Dienst. Melde dich bei Snacklist an und bestätige, welche Listen Claude lesen und ändern darf. Unter Verbundene Apps kannst du die Verbindung wieder trennen.",
  );
function conversation() {
  const open = s.items.filter((item) => !s.checked?.includes(item));
  const shown =
    open.slice(0, 3).map(name).join(", ") + (open.length > 3 ? " …" : "");
  // Local examples only. Never pass a list to an assistant or mutate it.
  const [request, salad] = open.includes("pasta")
    ? [
        t(
          "Add what I still need for pasta salad with cucumber and feta.",
          "Ergänze, was mir für Nudelsalat mit Gurke und Feta fehlt.",
        ),
        [name("pasta"), t("Cucumber", "Gurke"), "Feta"],
      ]
    : open.includes("avocado")
      ? [
          t(
            "Add what I still need for avocado salad with tomatoes and lime.",
            "Ergänze, was mir für Avocadosalat mit Tomaten und Limette fehlt.",
          ),
          [name("avocado"), name("tomatoes"), t("Lime", "Limette")],
        ]
      : [
          t(
            "Add what’s missing for a salad with cucumber, lettuce and radishes.",
            "Ergänze, was für einen Salat mit Gurke, Kopfsalat und Radieschen fehlt.",
          ),
          t(
            ["Cucumber", "Lettuce", "Radishes"],
            ["Gurke", "Kopfsalat", "Radieschen"],
          ),
        ];
  const missing = salad.filter(
    (item) =>
      !open.some((x) => item.toLowerCase() === name(x).trim().toLowerCase()),
  );
  return `<section class="conversation">
    <strong>${t("Example chat with Claude", "Beispielchat mit Claude")}</strong>
    <div class="request">${request}</div>
    ${shown ? `<small>${t("On your list", "Auf deiner Liste")} · ${shown}</small>` : ""}
    <div class="answer"><b>Claude</b> · ${missing.length ? t("Added to Snacklist", "Zu Snacklist hinzugefügt") : t("Everything is on your list.", "Alles steht auf deiner Liste.")}</div>
    ${missing.length ? `<div class="added">＋ ${missing.join(", ")}</div>` : ""}
  </section>`;
}
function usageLimits() {
  return `<section class="limits"><strong>${t("Usage limits", "Nutzungsgrenzen")}</strong>
    ${p(t("Your assistants and API keys share 1,000 requests per account each day. Each assistant call counts. The daily limit resets at 00:00 UTC.", "Für Assistenten und API-Schlüssel zusammen hast du täglich 1.000 Anfragen pro Konto. Jeder Assistentenaufruf zählt. Um 00:00 UTC beginnt der neue Tag."))}
    ${p(t("Each API key can send up to 20 requests at once. Capacity refills at 60 requests per minute. One API request can add up to 50 items.", "Jeder API-Schlüssel erlaubt bis zu 20 Anfragen auf einmal. Pro Minute kommen 60 Anfragen nach. Mit einer API-Anfrage kannst du bis zu 50 Artikel hinzufügen."))}
  </section>`;
}
const trust = () =>
  p(
    t(
      "Your list stays free. No account needed to try it.",
      "Deine Liste bleibt kostenlos. Zum Ausprobieren brauchst du kein Konto.",
    ),
  );
// Recorded App Store prices in cents, ordered yearly, monthly, Lifetime.
// See LEGAL-COPY.md for the App Store Connect verification dates.
const storePrices = {
  DE: cents,
  US: [2499, 399, 14999],
  GB: [2199, 399, 12999],
  AU: [3999, 699, 22999],
};
function price(index, equivalent = false) {
  if (!winner()) return euro(cents[index]);
  const code = storefront();
  const amount = storePrices[code][index];
  const value = equivalent ? Math.round(amount / 12) : amount;
  if (code === "DE") return euro(value);
  return { US: "$", GB: "£", AU: "A$" }[code] + (value / 100).toFixed(2);
}
function reassurance() {
  const note = t(
    "No account needed. Without sign-in, your list stays only on this device. Restore purchases with your Apple or Google account, or sign in later to back up the list.",
    "Kein Konto nötig. Ohne Anmeldung bleibt deine Liste nur auf diesem Gerät. Käufe wiederherstellen geht mit deinem Apple- oder Google-Konto. Melde dich später an, um die Liste zu sichern. Alle Preise inkl. MwSt.",
  );
  return `<section class="recovery">${p(note)}${winner() ? (s.signed ? backedUp() : btn("sign", signBackup(), "list", "link")) : ""}${restore()}</section>`;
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
const backedUp = () =>
  p(
    t(
      "Demo · Signed in. Your list is backed up.",
      "Demo · Angemeldet. Deine Liste ist gesichert.",
    ),
  );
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

  const regional = {
    US: ["Trader Joe's", "Costco", "Kroger", "Walmart", "Target"],
    GB: ["Tesco", "Aldi", "Sainsbury's", "Boots", "M&S"],
    AU: ["Woolworths", "Coles", "Aldi"],
    DE: ["Aldi", "REWE", "Edeka", "Lidl", "dm", "Rossmann"],
  }[storefront()];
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
        )
      );
    case "ingredients":
      if (s.meal != null)
        return (
          h(t("Already at home?", "Schon zu Hause?")) +
          p(
            t(
              "Tap what you have to leave it off the list. Tap again to undo.",
              "Tippe an, was du schon hast. Es kommt nicht auf die Liste. Erneut tippen macht das rückgängig.",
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
        p(
          t(
            "Pick items or type your own to start your list.",
            "Wähle Artikel oder gib eigene ein, um deine Liste zu starten.",
          ),
        ) +
        chips([...staples, "paste"]) +
        add +
        summary() +
        primary(c.onboardingNext, "next", "", !s.items.length)
      );
    case "setup":
      return (
        h(t("Where do you shop?", "Wo kaufst du ein?")) +
        p(
          t(
            "Optional. Groceries start at your first grocery store. You can move them later.",
            "Optional. Lebensmittel kommen in den ersten Supermarkt. Du kannst sie später verschieben.",
          ),
        ) +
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
        p(
          t(
            "Choose partner or family to see how sharing works.",
            "Wähle Partner oder Familie, um das Teilen auszuprobieren.",
          ),
        ) +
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
        `<section class="remember">${p(t("Optional. Remember your stores, who shops and any starter meal on this device for better suggestions next time? Clear preferences in More anytime.", "Optional. Läden, wer einkauft und ggf. das gewählte Gericht für bessere Vorschläge beim nächsten Mal auf diesem Gerät merken? Unter Mehr jederzeit löschbar."))}
        <div>${select("remember", t("Remember preferences", "Einstellungen merken"), "yes", s.remember === true)}${select("remember", t("Don’t remember preferences", "Einstellungen nicht merken"), "no", s.remember === false)}</div>
        ${p(t("You keep your shopping list either way.", "Deine Einkaufsliste bleibt in beiden Fällen erhalten."))}</section>` +
        free() +
        btn(
          "next",
          t("See optional Premium plans", "Optionale Premium-Angebote ansehen"),
          "",
          "link",
        )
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
        (s.signed ? backedUp() : btn("sign", signBackup(), "list", "link")) +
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
        (!s.signed ? sharing() : "")
      );
    case "more":
      return (
        h(t("More", "Mehr")) +
        subscription() +
        restore() +
        (s.signed ? backedUp() : btn("sign", signBackup(), "more")) +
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
