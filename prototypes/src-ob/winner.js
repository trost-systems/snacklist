function handleWinner(act, v) {
  switch (act) {
    case "switchList": {
      const current = {};
      for (const key of [
        "items",
        "title",
        "checked",
        "stops",
        "assignments",
        "moves",
        "share",
      ]) {
        current[key] = s[key];
        s[key] = s.otherList[key];
      }
      s.otherList = current;
      s.moving = null;
      s.edit = false;
      render();
      break;
    }
    case "go":
      if (v === "setup") {
        s.stores = [...(s.stops ?? [])];
      }
      if (step === "pay") s.confirming = false;
      return false;
    case "applyStores":
      s.stops = [...s.stores];
      s.stores = [];
      s.assignments = null;
      s.moving = null;

      handle("back");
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
    case "cancel":
      s.confirming = false;
      render();
      break;
    case "shop":
      if (v) toggle(s.stores, v);

      render(true);
      break;
    case "buy":
      if (s.plan === 2 && s.billed && !s.confirming) {
        s.confirming = true;
        render();
        break;
      }
      s.confirming = false;
      return false;
    case "add":
    case "remove":
      s.assignments = null;
      s.moving = null;
      if (act === "remove") s.moves?.delete(s.items[+v]);
      return false;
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
      if (step === "setup") {
        s.stores = [];
      }
      return false;
    default:
      return false;
  }
  return true;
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
function shareButton(c) {
  return btn("go", c.flatShare, "share", "secondary");
}
function sharing() {
  const open = s.items.filter((x) => !s.checked?.includes(x));
  return `<section class="list-share">
 ${btn("shareText", t("Share as text", "Als Text teilen"), "", "link", `aria-expanded="${!!s.share}"`)}
 ${s.share ? p(t("Preview only · ", "Nur Vorschau · ") + (open.map(name).join(", ") || t("No items yet", "Noch keine Artikel"))) + btn("shareText", t("Back", "Zurück"), "", "secondary") : ""}
 </section>`;
}
function shareScreen(c) {
  if (!s.signed)
    return (
      h(t("To share, create an account", "Zum Teilen brauchst du ein Konto")) +
      p(
        t(
          "Your list syncs across phones. You control who has access and can get your list back by signing in on a new phone.",
          "Deine Liste bleibt auf allen verbundenen Handys aktuell. Du bestimmst, wer Zugriff hat. Auf einem neuen Handy meldest du dich an und hast deine Liste wieder.",
        ),
      ) +
      primary(c.jh2InviteSheetCreate, "sign", "share") +
      btn("back", c.cancel, "", "secondary")
    );
  if (s.title)
    return (
      h(c.flatShare) +
      p(
        t(
          "Only owners and admins can invite people to this list.",
          "Nur Eigentümer und Admins können Personen zu dieser Liste einladen.",
        ),
      ) +
      sharing() +
      primary(c.done, "back")
    );
  return (
    h(c.inviteTitle) +
    result() +
    `<section class="summary invitation" role="status">${p(t("Demo invite code · 246810", "Demo-Einladungscode · 246810"))}${p(t("Nothing sent.", "Nichts gesendet."))}</section>` +
    (s.finished
      ? primary(c.done, "back")
      : primary(c.onboardingNext, "handoff", "live"))
  );
}
function preview(items) {
  if (!items.length) return "";
  return `<strong>${items.length} ${t("to buy", "auf der Liste")}</strong><div class="draft-items">${items.map((x) => `<span>${icon(x)}${name(x)}</span>`).join("")}</div>`;
}
// Render the finished outcome. Motion is progressive enhancement only.
const clipItem = (item, cls = "") =>
  `<span class="clip-item ${cls}">${icon(item)}${name(item)}</span>`;
function pasteClip() {
  const raw = ["milk", "bread", "milk"].map(name).join(", ");
  return `<section class="clip" data-clip="paste">
 <strong>${t("Example · Paste", "Beispiel · Einfügen")}</strong>
 <div class="clip-source">${raw}</div>
 <div class="clip-pair">${parse(raw)
   .map((x) => clipItem(x, "arrive"))
   .join("")}</div></section>`;
}
function liveClip() {
  return `<section class="clip" data-clip="live">
 <strong>${t("Example · Shared list", "Beispiel · Gemeinsame Liste")}</strong>
 <div class="clip-pair">
 <div>Alex${clipItem("eggs", "arrive")}</div>
 <div>${t("You", "Du")}${clipItem("eggs", "sync")}</div>
 </div></section>`;
}
function storeClip() {
  return `<section class="clip" data-clip="stores">
 <strong>${t("Example · Group by store", "Beispiel · Nach Laden gruppieren")}</strong>
 <div class="clip-pair">
 <div>${t("Supermarket", "Supermarkt")}${clipItem("milk", "sort-left")}</div>
 <div>${t("Drugstore", "Drogerie")}${clipItem("paste", "sort-right")}</div>
 </div></section>`;
}
function assistantExample(compact = false) {
  const open = s.items.filter((x) => !s.checked?.includes(x));
  const items = open.length ? open : ["milk", "bread"];
  const label =
    open.length && !s.title
      ? t("Example chat · your list", "Beispielchat · deine Liste")
      : t("Example chat · sample list", "Beispielchat · Beispielliste");
  const request =
    t("Check off “", "Hake „") +
    name(items[0]) +
    t("” on my shopping list.", "“ auf meiner Einkaufsliste ab.");
  const notice = t(
    "Nothing was sent to an assistant.",
    "Es wurde nichts an einen Assistenten gesendet.",
  );
  if (compact)
    return `<section class="clip" data-clip="premium">
 <strong>Premium · ${label}</strong>
 <div class="clip-source">${request}</div>
 <div class="clip-item">${icon(items[0])}<span class="tick">✓</span><span class="strike">${name(items[0])}</span></div>
 <small>${notice}</small></section>`;
  return `<section class="conversation">
 <strong>${label}</strong>
 <div class="request">${request}</div>
 <div class="reply"><s>✓ ${name(items[0])}</s>${items
   .slice(1, 3)
   .map((item) => `<div>□ ${name(item)}</div>`)
   .join("")}${items.length > 3 ? " …" : ""}</div>
 <small>${notice}</small></section>`;
}
const connect = () =>
  t(
    "With Premium, a compatible AI assistant can add or check off items on this list from chat. Premium also includes API access.",
    "Mit Premium kann ein kompatibler KI-Assistent im Chat Artikel auf diese Liste setzen oder abhaken. Premium enthält auch API-Zugriff.",
  ) +
  " " +
  t(
    "External AI is separate and optional. To connect an assistant, sign in and approve access. Check that your assistant’s plan supports list updates.",
    "Externe KI ist separat und freiwillig. Um einen Assistenten zu verbinden, melde dich an und erlaube den Zugriff. Prüfe, ob dein KI-Tarif Listenänderungen unterstützt.",
  );
function result() {
  return (
    '<section class="summary"><strong>' +
    (s.title
      ? esc(s.title)
      : s.items.length
        ? count()
        : t("No items yet", "Noch keine Artikel")) +
    "</strong><div>" +
    s.items.slice(0, 3).map(name).join(" · ") +
    (s.items.length > 3 ? " …" : "") +
    "</div></section>"
  );
}
const recoveryHelp = () =>
  t(
    "Restoring purchases recovers Premium only. Sign in before switching phones to back up your list.",
    "„Käufe wiederherstellen“ stellt nur Premium wieder her. Melde dich vor dem Handywechsel an, um deine Liste zu sichern.",
  );
function usageLimits() {
  return `<section class="limits"><strong>${t("Usage limits", "Nutzungsgrenzen")}</strong>
    ${p(t("Your assistants and API keys share 1,000 requests per account each day. Each assistant call counts. The daily limit resets at 00:00 UTC.", "Für Assistenten und API-Schlüssel zusammen hast du täglich 1.000 Anfragen pro Konto. Jeder Assistentenaufruf zählt. Um 00:00 UTC beginnt der neue Tag."))}
    ${p(t("Each API key can send up to 20 requests at once. Capacity refills at 60 requests per minute. One API request can add up to 50 items.", "Jeder API-Schlüssel erlaubt bis zu 20 Anfragen auf einmal. Pro Minute kommen 60 Anfragen nach. Mit einer API-Anfrage kannst du bis zu 50 Artikel hinzufügen."))}
  </section>`;
}
// Recorded App Store prices in cents, ordered yearly, monthly, Lifetime.
// See LEGAL-COPY.md for the App Store Connect verification dates.
const storePrices = {
  DE: cents,
  US: [2499, 399, 14999],
  GB: [2199, 399, 12999],
  AU: [3999, 699, 22999],
};
function price(index, equivalent = false) {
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
  const add = field("add", c.tripItemName, t("+ Add", "+ Hinzufügen"));

  const regional = {
    US: [
      "Walmart",
      "Aldi",
      "Publix",
      "Trader Joe's",
      "Costco",
      "Kroger",
      "Target",
    ],
    GB: ["Tesco", "Aldi", "Sainsbury's", "Boots", "M&S"],
    AU: ["Woolworths", "Coles", "Aldi"],
    DE: ["Aldi", "REWE", "Edeka", "Lidl", "dm", "Rossmann"],
  }[storefront()];
  switch (step) {
    case "partner":
      return (
        assistantExample(true) +
        h(t("Who shops with you?", "Wie kauft ihr ein?")) +
        t(
          ["We take turns", "Shop together", "Just me"],
          ["Wir wechseln uns ab", "Wir gehen zusammen", "Nur ich"],
        )
          .map((label, i) => btn("answer", label, i))
          .join("")
      );
    case "handoff":
      return (
        result() +
        h(t("Pass the list along?", "Liste weitergeben?")) +
        liveClip() +
        shareButton(c) +
        btn("handoff", t("Share as text", "Als Text teilen"), "text") +
        btn("handoff", c.joinWithCode, "join") +
        btn("handoff", t("Decide later", "Später entscheiden"), "later")
      );
    case "share":
      return shareScreen(c);
    case "join":
      return (
        h(c.joinWithCode) +
        p(
          t(
            "You need an account to sync a live list and manage access.",
            "Für die Synchronisierung einer Live-Liste und die Zugriffsverwaltung brauchst du ein Konto.",
          ),
        ) +
        (s.signed
          ? p(
              t(
                "Use the sample code 246810.",
                "Nutze den Beispielcode 246810.",
              ),
            ) + field("join", "Code", t("Join", "Beitreten"))
          : primary(
              t(
                "Sign in for a live shared list",
                "Für eine gemeinsame Live-Liste anmelden",
              ),
              "sign",
              "join",
            ))
      );
    case "paste":
      return (
        btn("handoff", c.joinWithCode, "join", "secondary") +
        h(t("From WhatsApp or Notes", "Aus WhatsApp oder Notizen")) +
        p(
          t(
            "Example data only. Separate items with commas or new lines.",
            "Nur Beispieldaten. Trenne Artikel mit Kommas oder Zeilenumbrüchen.",
          ),
        ) +
        `<textarea autocomplete="off" aria-label="${c.listMain}" placeholder="${t("e.g. 6 eggs, milk, bread", "z. B. 6 Eier, Milch, Brot")}">${esc(s.raw ?? "")}</textarea>` +
        `<div class="draft-preview" aria-live="polite">${preview(parse(s.raw ?? ""))}</div>` +
        pasteClip() +
        btn("example", t("Use example", "Beispiel einsetzen")) +
        primary(c.onboardingNext, "go", "partner")
      );
    case "text":
      return (
        h(t("Share preview", "Vorschau zum Teilen")) +
        p(
          t(
            "Demo only. Nothing sent.",
            "Nur eine Demo. Es wurde nichts gesendet.",
          ),
        ) +
        p(
          s.items.map(name).join(", ") ||
            t("No items yet", "Noch keine Artikel"),
        ) +
        primary(c.onboardingNext, "go", "labor") +
        btn("back", t("Back", "Zurück"), "", "secondary")
      );
    case "labor":
      return img("pickle", "art") + h(c.listMain) + result();
    case "consent":
      return (
        h(
          t(
            "May we use your answers to improve onboarding?",
            "Dürfen wir deine Antworten nutzen, um den Einstieg zu verbessern?",
          ),
        ) +
        p(
          t(
            "We’d use your answer about who shops in your household and whether you pasted or typed a list. We’d exclude all list contents.",
            "Wir würden auswerten, wer bei euch einkauft und ob du eine Liste eingefügt oder eingetippt hast. Den Inhalt deiner Liste würden wir nicht verwenden.",
          ),
        ) +
        p(
          t(
            "With your consent, we’d send these answers to PostHog in the EU under an anonymous ID. We’d link them to your account only if you sign up later.",
            "Mit deiner Zustimmung würden wir diese Antworten unter einer anonymen ID an PostHog in der EU senden. Nur wenn du dich später registrierst, würden wir sie mit deinem Konto verknüpfen.",
          ),
        ) +
        p(
          t(
            "If you decline or make no choice, we store nothing.",
            "Wenn du ablehnst oder nichts auswählst, speichern wir nichts.",
          ),
        ) +
        `<label class="choice"><input type="radio" name="analytics" value="yes">${t("Accept", "Zustimmen")}</label>
 <label class="choice"><input type="radio" name="analytics" value="no">${t("Decline", "Ablehnen")}</label>` +
        primary(c.onboardingNext, "consent", "", true)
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
        storeClip() +
        '<div class="store-options">' +
        [...new Set([...regional, ...s.stores])]
          .map((x) => select("shop", esc(x), x, s.stores.includes(x)))
          .join("") +
        "</div>" +
        field(
          "shop",
          t("Store name", "Ladenname"),
          t("Add store", "Laden hinzufügen"),
        ) +
        primary(c.done, "applyStores")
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
        primary(
          s.finished ? t("Go to my list", "Zu meiner Liste") : c.onboardingNext,
          "go",
          "list",
        )
      );
    case "list":
      return (
        h(esc(s.title || c.listMain)) +
        add +
        `<div class="list-tools">${btn("go", t("Group by store", "Nach Laden gruppieren"), "setup", "link")}${btn("edit", s.edit ? c.done : t("Edit list", "Liste bearbeiten"), "", "link")}</div>` +
        shareButton(c) +
        sharing() +
        (s.otherList
          ? btn(
              "switchList",
              s.title ? c.listMain : t("Shared list", "Gemeinsame Liste"),
              "",
              "link",
            )
          : "") +
        groupedRows(!!s.edit)
      );
    case "more":
      return (
        h(t("More", "Mehr")) +
        subscription() +
        restore() +
        (!s.signed ? p(recoveryHelp()) : "") +
        (s.signed ? backedUp() : btn("sign", signBackup(), "more")) +
        btn("restart", t("Restart demo", "Demo neu starten"))
      );
  }
}
