const copy={"en":{"flatShare":"Share list","jh2InviteSheetCreate":"Create account","flatFirst":"Your first list","tripItemName":"Item","inviteTitle":"Invite member","listMain":"Shopping list","marketNameStores":"Name and stores","marketLocalDraft":"Only on this device","marketLocalInfo":"Your list starts private. Share it whenever you like.","marketStartEmpty":"Start with an empty list","joinWithCode":"Join with a code","addFieldHint":"What do you need?","onboardingNext":"Continue","done":"Done","premiumBuyYearly":"Subscribe yearly · {price}","premiumBuyMonthly":"Subscribe monthly · {price}","premiumBuyLifetime":"Buy Lifetime · {price}","premiumBuyAnyway":"Buy anyway","premiumRenewal":"Renews automatically every year until you cancel. You can cancel at any time in your app store; Premium then stays active until the end of the paid year.","premiumMonthlyRenewal":"{price} per month. Renews automatically every month until you cancel. You can cancel at any time in your app store; Premium then stays active until the end of the paid month.","premiumLifetimeWhileYearlySubscriber":"You already have a subscription. It keeps running and being billed after the one-time purchase until it is cancelled; the rest of the paid period isn't refunded automatically. You can cancel it in [Manage subscription]. Snacklist can't cancel it.","premiumBillingTitle":"Subscription","cancel":"Cancel"},"de":{"flatShare":"Liste teilen","jh2InviteSheetCreate":"Konto erstellen","flatFirst":"Deine erste Liste","tripItemName":"Artikel","inviteTitle":"Mitglied einladen","listMain":"Einkaufsliste","marketNameStores":"Name und Läden","marketLocalDraft":"Nur auf diesem Gerät","marketLocalInfo":"Deine Liste ist privat, bis du sie teilst.","marketStartEmpty":"Mit leerer Liste starten","joinWithCode":"Mit Code beitreten","addFieldHint":"Was brauchst du?","onboardingNext":"Weiter","done":"Fertig","premiumBuyYearly":"Jährlich abschließen · {price}","premiumBuyMonthly":"Monatlich abonnieren · {price}","premiumBuyLifetime":"Lifetime kaufen · {price}","premiumBuyAnyway":"Trotzdem kaufen","premiumRenewal":"Verlängert sich jedes Jahr automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Jahres aktiv.","premiumMonthlyRenewal":"{price} pro Monat. Verlängert sich jeden Monat automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Monats aktiv.","premiumLifetimeWhileYearlySubscriber":"Du hast schon ein Abo. Es läuft nach dem Einmalkauf weiter und wird weiter abgerechnet, bis es gekündigt wird; der restliche bezahlte Zeitraum wird nicht automatisch erstattet. Du kannst es unter [Abo verwalten] kündigen. Snacklist kann das Abo nicht kündigen.","premiumBillingTitle":"Abo","cancel":"Abbrechen"}};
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
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const name = (x) => (Object.hasOwn(products, x) ? t(...products[x]) : esc(x));
const img = (x, cls = "") =>
  `<img class="${cls}" alt="" src="../../synced/${x}.png">`;
const icon = (x) => img(Object.hasOwn(products, x) ? x : "bag");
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
  if (handleWinner(act, v)) return;
  const i = Number(v);
  switch (act) {
    case "back":
      step = historySteps.pop() || "paste";
      s.notice = "";
      return render();
    case "answer":
      s.partner = i;
      return go(historySteps.at(-1) === "join" ? "labor" : "handoff");
    case "handoff":
      s.handoff = v;
      return go(["join", "text"].includes(v) ? v : "labor");
    case "join":
      if (!s.signed || v !== "246810") {
        s.notice = t(
          "Use the sample code 246810.",
          "Nutze den Beispielcode 246810.",
        );
        break;
      }
      // An invitation opened from entry still needs the household answer.
      s.handoff = "join";
      return go(historySteps.at(-1) === "paste" ? "partner" : "labor");
    case "example":
      s.raw = example();
      break;
    case "go":
      if (v === "list" && !s.finished) return go("consent");
      return go(v);
    case "sign":
      s.signed = true;
      if (v === step) return render();
      return go(v);
    case "consent":
      // Simulate either decision without persisting the choice or emitting events.
      finish();
      return go("list");
    case "add":
      v = parseSingle(v);
      if (v && !s.items.includes(v)) s.items.push(v);
      break;
    case "edit":
      s.edit = !s.edit;
      break;
    case "remove":
      s.checked = s.checked?.filter((x) => x !== s.items[i]);
      s.items.splice(i, 1);
      break;
    case "check":
      toggle((s.checked ??= []), s.items[i]);
      break;
    case "plan":
      s.plan = i;
      break;
    case "buy":
      s.paid = s.plan;
      return go("success");
    case "restore":
      s.paid ??= 0;
      return go(s.finished ? "more" : "success");
    case "restart":
      reset();
      return render();
  }
  render(true);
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
function field(action, placeholder, label = "＋", value = "") {
  return `<form data-action="${action}"><input autocomplete="off" name="field" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(value)}" maxlength="80" required><button aria-label="${label === "＋" ? t("Add", "Hinzufügen") : label}">${label}</button></form>`;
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
function euro(amount) {
  return (amount / 100).toFixed(2).replace(".", ",") + " €";
}
function plans() {
  const names = t(
    ["Yearly", "Monthly", "Lifetime"],
    ["Jährlich", "Monatlich", "Lifetime"],
  );
  return names.map((label, i) => label + " · " + price(i));
}
const restore = () =>
  btn("restore", t("Restore purchases", "Käufe wiederherstellen"), "", "link");
const free = () =>
  btn("go", t("Continue free", "Weiter kostenlos nutzen"), "list", "secondary");
function paywall() {
  const c = copy[t("en", "de")];
  const monthly = price(1);
  const equivalent = price(0, true);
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
  if (s.confirming) return lifetimeWarning(c);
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
          : `<span>${t("Yearly", "Jährlich")} <strong class="year-total">${price(0)}</strong><small>${detail}</small></span>`,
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
  return (
    title +
    assistantExample() +
    p(connect()) +
    included +
    tiles +
    actions +
    reassurance() +
    usageLimits()
  );
}
function phone() {
  const post = ["list", "more"].includes(step),
    c = copy[t("en", "de")];
  const back =
    step === "pay"
      ? btn(
          "go",
          "×",
          "list",
          "back close",
          'aria-label="' + t("Close", "Schließen") + '"',
        )
      : ["partner", "handoff", "share", "join", "setup"].includes(step)
        ? btn(
            "back",
            "‹",
            "",
            "back",
            'aria-label="' + t("Back", "Zurück") + '"',
          )
        : "";
  return `<section class="ak-phone" style="--ts:${big ? 1.5 : 1}"><div class="ak-phone-inner">
 <div class="ak-status">9:41<span class="ak-status-icons"><i class="ak-status-signal"></i><i class="ak-status-battery"></i></span></div>
 <header>${back}${img("sprig-full").replace('alt=""', 'alt="Snacklist"')}</header>
 <div class="scroll" data-obw>${winnerScreen(c)}${s.notice ? p(s.notice) : ""}</div>
 ${post ? `<nav>${select("go", "☷ " + t("List", "Liste"), "list", step === "list")}${select("go", "••• " + t("More", "Mehr"), "more", step === "more")}</nav>` : ""}</div></section>`;
}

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

function notes() {
  return `<section class="panel"><h2>${t("Compare the paths", "Wege im Vergleich")}</h2>
 <p><b>OB-R2</b> · ${t("Everyone sees Premium after list setup. Close, purchase or restore leads to optional consent, then the list.", "Nach dem Listenaufbau sehen alle Premium. Nach Schließen, Kauf oder Wiederherstellung folgt die freiwillige Einwilligung, dann die Liste.")}</p>
 <p><b>OB-R2B</b> · ${t("Only “We take turns” or “Shop together” triggers the offer. “Just me” goes straight to consent. Everyone sees consent before the list.", "Nur „Wir wechseln uns ab“ oder „Wir gehen zusammen“ führt zum Angebot. Bei „Nur ich“ folgt direkt die Einwilligungsfrage. Alle sehen sie vor der Liste.")}</p>
 <p>${t("Future research only — import from other list apps or parse free text with a fast, inexpensive model. This demo just splits pasted items and removes duplicates.", "Später untersuchen — Import aus anderen Listen-Apps oder Freitextanalyse mit einem schnellen, günstigen Modell. Die Demo trennt nur eingefügte Artikel und entfernt Duplikate.")}</p>
 <p><b>Legal</b> · ${t("Proposed only, pending review. With consent, send answer events to PostHog EU project 319492 under the anonymous ID. At sign-up, identify links them to the user ID. Without consent, store nothing. This replaces the device-only assumption. The demo neither saves nor sends answers.", "Vorschlag zur Prüfung. Mit Einwilligung gehen Antworten als Ereignisse unter der anonymen ID an PostHog EU, Projekt 319492. Bei Registrierung verknüpft identify sie mit der Nutzer-ID. Ohne Zustimmung nichts speichern. Das ersetzt die bisherige rein lokale Speicherung. Die Demo speichert und sendet keine Antworten.")}</p>
 <p>${[6, 5, 4].map((v) => `<a href="../ob-v${v}/?o=obw">OB-W v${v}</a>`).join(" · ")}</p></section>`;
}

const root = document.documentElement,
  main = document.querySelector("main");
const params = new URLSearchParams(location.search);
const stillFrames = params.get("anim") === "0";
root.dataset.animation = stillFrames ? "still" : "loop";
const options = ["obw", "obr2b"];
let o = params.get("o") === "obr2b" ? 1 : 0;
let de = params.get("lang") === "de",
  dark = params.get("theme") !== "light",
  big = params.get("text") === "150";
const t = (en, ger) => (de ? ger : en);
// Only persist an explicit choice. Unpinned links follow language changes.
let pinnedStore = Object.hasOwn(storePrices, params.get("store"))
  ? params.get("store")
  : null;
const storefront = () => pinnedStore ?? t("US", "DE");
const steps = {
  paste: ["Paste", "Einfügen"],
  partner: ["Who shops?", "Wer kauft ein?"],
  handoff: ["Handoff", "Übergabe"],
  join: ["Join", "Beitreten"],
  text: ["Share preview", "Vorschau zum Teilen"],
  share: ["Share list", "Liste teilen"],
  labor: ["Labor", "Aufbau"],
  pay: ["Paywall", "Preise"],
  success: ["Payment success", "Kauf bestätigt"],
  consent: ["Consent", "Einwilligung"],
  list: ["List", "Liste"],
  setup: ["Stores", "Läden"],
  more: ["More", "Mehr"],
};
let s, step, historySteps, timer;
function reset() {
  s = {
    items: [],
    stores: [],
    plan: 0,
    paid: null,
    billed: params.get("billed") === "1",
    signed: false,
  };
  historySteps = [];
  step = "paste";
}
function jump(key) {
  reset();
  if (!["partner", "handoff", "join", "paste"].includes(key)) {
    s.partner = 0;
    s.raw = "Milk, Eggs";
    s.items = parse(s.raw);
  }
  if (key === "success") s.paid = 0;
  if (["list", "more", "setup"].includes(key)) finish();
  if (key === "setup") step = "list";
  if (["share", "join", "text"].includes(key)) step = "handoff";
  go(key);
}
function finish() {
  delete s.partner;
  delete s.raw;
  delete s.handoff;
  historySteps = [];
  s.finished = true;
}
function go(key) {
  historySteps.push(step);
  step = key;
  if (key === "partner") s.items = parse(s.raw ?? "");
  if (key === "pay") s.plan = 0;
  if (key === "labor") {
    s.deadline = performance.now() + 1200;
    if (s.handoff === "join") {
      // Joining never adds a private draft to someone else's list.
      if (s.items.length) s.otherList = { items: s.items };
      s.items = ["bread", "milk"];
      s.title = t("Shared list", "Gemeinsame Liste");
    } else {
      s.items = parse(s.raw ?? "");
    }
  }
  s.notice = "";
  render();
}
function pills(label, action, entries, current) {
  return `<div class="ak-pills"><span class="ak-pills-label">${label}</span>${entries.map(([key, name]) => `<button data-act="${action}" data-value="${key}" aria-pressed="${key === current}" class="${key === current ? "on" : ""}">${name}</button>`).join("")}</div>`;
}
function render(keep = false) {
  clearTimeout(timer);
  const top = keep ? main.querySelector(".scroll")?.scrollTop : 0;
  root.lang = t("en", "de");
  root.dataset.theme = dark ? "dark" : "light";
  const names = ["OB-R2", "OB-R2B"];
  const url = new URL(location.href);
  url.search = new URLSearchParams({
    o: options[o],
    lang: root.lang,
    theme: root.dataset.theme,
    text: big ? 150 : 100,
    step,
    ...(stillFrames ? { anim: "0" } : {}),
    ...(pinnedStore ? { store: pinnedStore } : {}),
    ...(s.billed ? { billed: "1" } : {}),
  });
  history.replaceState(null, "", url);
  main.innerHTML = `<header class="ak-hero"><p class="ak-kicker"><a href="../../">← ${t("Prototype rounds", "Prototyprunden")}</a> / Snacklist · OB-R2 / OB-R2B</p>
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
 ${pills(
   t("Storefront", "Store-Region"),
   "storefront",
   Object.keys(storePrices).map((code) => [code, code]),
   storefront(),
 )}</section>
 <div class="stage"><aside><div class="options">${names.map((name, i) => `<button data-act="option" data-value="${i}" aria-pressed="${i === o}"><strong>${name}</strong></button>`).join("")}</div>
 <div class="panel">${pills(
   t("Jump to", "Direkt zu"),
   "jump",
   Object.entries(steps).map(([k, label]) => [k, t(...label)]),
   step,
 )}
 <p class="muted">${t("Jumping loads a sample. All purchases, sign-ins and sharing are simulated. Use mock data only.", "Sprünge laden Beispieldaten. Käufe, Anmeldung und Teilen sind simuliert. Bitte nur Testdaten verwenden.")}</p></div>
 </aside>${phone()}</div>${notes()}`;
  main.querySelector(".scroll").scrollTop = top || 0;
  if (step === "labor") {
    timer = setTimeout(
      () => {
        const offer = o === 0 || s.partner === 0 || s.partner === 1;
        go(offer ? "pay" : "consent");
      },
      Math.max(0, s.deadline - performance.now()),
    );
  }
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
main.onchange = (e) => {
  if (e.target.name === "analytics")
    main.querySelector("[data-act=consent]").disabled = false;
};
main.oninput = (e) => {
  if (e.target.matches("textarea")) {
    s.raw = e.target.value;
    main.querySelector(".draft-preview").innerHTML = preview(parse(s.raw));
  }
};
main.onsubmit = (e) => {
  e.preventDefault();
  handle(e.target.dataset.action, e.target.elements.field.value.trim());
};
reset();
const initial = params.get("step");
if (Object.hasOwn(steps, initial)) jump(initial);
else render();
