const $ = (q) => document.querySelector(q);
const names = ["Today", "PP1", "PP2", "PP3", "PP4", "PP5"];
const params = new URLSearchParams(location.search);
let n = Math.max(
  0,
  names.map((x) => x.toLowerCase()).indexOf(params.get("o") || "pp1"),
);
let state = [1, 2, 3, 4].find((i) => String(i) === params.get("s")) || 0,
  dark = params.get("theme") === "dark",
  large = params.get("text") === "310";
let de = params.get("lang") === "de";
const [englishMetrics, germanMetrics] = await Promise.all(
  ["metrics", "metrics-de"].map((name) =>
    fetch("/src-pp/" + name + ".json").then((r) => r.json()),
  ),
);
function render() {
  document.documentElement.lang = de ? "de" : "en";
  const t = (en, german) => (de ? german : en);
  const rows = de ? germanMetrics : englishMetrics;
  const labels = [t("Today", "Heute"), ...names.slice(1)];
  const screens = [
    t("Success", "Kauf bestätigt"),
    t("Renewing", "Aktives Abo"),
    t("Cancelled", "Gekündigt"),
    t("Expired", "Abgelaufen"),
    t("Free · More", "Kostenlos · Mehr"),
  ];

  const concepts = [
    [
      t("Today", "Heute"),
      t(
        "Payment returns to the sales page. The current subscription competes with Lifetime. More has a plain Premium row.",
        "Nach dem Kauf erscheint wieder die Angebotsseite. Lifetime konkurriert mit dem aktiven Abo. Unter „Mehr“ steht Premium als einfache Zeile.",
      ),
    ],
    [
      t("Premium pass", "Premium-Pass"),
      t(
        "A mascot welcome becomes a reusable membership card. Free accounts see a preview of the pass.",
        "Das Maskottchen begrüßt dich auf deiner Mitgliedskarte. Kostenlose Konten sehen eine Vorschau.",
      ),
    ],
    [
      t("Plan timeline", "Abo im Zeitverlauf"),
      t(
        "Trace the payment and next billing date. More leads with annual cost and cancellation terms.",
        "Eine Zeitleiste zeigt die Zahlung und den nächsten Abrechnungstermin. Unter „Mehr“ stehen Jahrespreis und Kündigung im Mittelpunkt.",
      ),
    ],
    [
      t("First recipe", "Erstes Rezept"),
      t(
        "Try a pizza example after payment or from More. Management keeps setup help below billing.",
        "Probiere das Pizzabeispiel nach dem Kauf oder unter „Mehr“ aus. Die Einrichtungshilfe steht unter den Abrechnungsdaten.",
      ),
    ],
    [
      t("Itemised receipt", "Zahlungsübersicht"),
      t(
        "Keep a compact payment record with expandable billing help. More explains what stays free.",
        "Kompakte Zahlungsdaten mit aufklappbarer Hilfe zur Abrechnung. „Mehr“ erklärt, was kostenlos bleibt.",
      ),
    ],
    [
      t("Customer Center first", "Direkt zum Customer Center"),
      t(
        "A quick thank-you leads straight to self-service. More places a compact upgrade shortcut beside account settings.",
        "Nach einem kurzen Dank geht es direkt zur Aboverwaltung. Unter „Mehr“ steht das Angebot direkt beim Konto.",
      ),
    ],
  ];
  const art = (name, w = 96) =>
    `<img alt="" width="${w}" src="/synced/${name}.png">`;
  const btn = (label, to, cls = "primary") =>
    `<button class="${cls}" data-go="${to}">${label}</button>`;
  const box = (inner, cls = "") => `<div class="box ${cls}">${inner}</div>`;
  const title = (t) => `<h3>${t}</h3>`;
  const date = t("8 Jan 2028", "08.01.2028"),
    price = t("€24.99", "24,99 €"),
    year = price + t(" / year", " / Jahr"),
    lifetime = t("€149.99 once", "einmalig 149,99 €");
  const manage = () =>
    btn(
      t("Manage or cancel subscription", "Abo verwalten oder kündigen"),
      "center",
      "manage primary",
    );
  const policy = t(
    "Cancel in Apple Subscriptions before renewal. Access lasts through the paid period.",
    "Kündige vor der Verlängerung unter „Abonnements“ bei Apple. Premium bleibt bis zum Ende des bezahlten Zeitraums aktiv.",
  );
  const example = () =>
    box(
      t(
        "<small>Your AI chat · Example</small>",
        "<small>Dein KI-Chat · Beispiel</small>",
      ) +
        title("Pizza Margherita") +
        t(
          "“We have basil. Add the rest to our list.”",
          "„Basilikum ist da. Schreib den Rest auf die Liste.“",
        ) +
        '<div class="foods">' +
        ["dough", "tomatoes", "cheese"].map((f) => art(f, 56)).join("") +
        t(
          "</div>Pizza dough, tomatoes, mozzarella",
          "</div>Pizzateig, Tomaten, Mozzarella",
        ),
      "highlight",
    );
  const store = () => btn(t("Review yearly plan", "Jahresabo ansehen"), "buy");
  const restore = () =>
    btn(t("Restore purchases", "Kauf wiederherstellen"), "restore", "link");
  const help = () =>
    btn(t("Refund help", "Hilfe zur Erstattung"), "refund", "link");
  function today() {
    if (state === 4) return more();
    const active = state < 3;
    return (
      example() +
      "<center>" +
      title(
        t("From AI chat to shopping cart", "Vom KI-Chat bis zum Einkaufswagen"),
      ) +
      t(
        "Connect your own AI assistant to add missing ingredients straight from chat.<p>AI assistant not included.</p>",
        "Verbinde deinen KI-Assistenten und lass ihn fehlende Zutaten auf die Liste setzen.<p>KI-Assistent nicht enthalten.</p>",
      ) +
      btn(t("Check compatibility", "Passt mein Assistent?"), "demo", "link") +
      "</center>" +
      (active
        ? box(
            (state === 2
              ? t(
                  "Snacklist Premium active (yearly, Ends on {date})",
                  "Snacklist Premium aktiv (jährlich, läuft am {date} aus)",
                )
              : t(
                  "Snacklist Premium active (yearly, renews on {date})",
                  "Snacklist Premium aktiv (jährlich, verlängert sich am {date})",
                )
            ).replace("{date}", date),
            "highlight",
          ) +
          (state === 2
            ? ""
            : t(
                "You already have a subscription. It keeps running and being billed after the one-time purchase until it is cancelled. The rest of the paid period isn’t refunded automatically. You can cancel it in Manage subscription. Snacklist can’t cancel it.",
                "Du hast schon ein Abo. Es läuft nach dem Einmalkauf weiter und wird weiter abgerechnet, bis es gekündigt wird; der restliche bezahlte Zeitraum wird nicht automatisch erstattet. Du kannst es unter Abo verwalten kündigen. Snacklist kann das Abo nicht kündigen.",
              )) +
          btn(
            t("Manage or cancel subscription", "Abo verwalten oder kündigen"),
            "apple",
            "link manage",
          )
        : "") +
      (!active
        ? box(
            t(
              "Yearly · €24.99 per year incl. VAT",
              "Jährlich · 24,99 € pro Jahr, inkl. MwSt.",
            ),
            "highlight",
          )
        : "") +
      box(
        t(
          "Lifetime · €149.99 one-time incl. VAT",
          "Lifetime · 149,99 € einmalig, inkl. MwSt.",
        ),
        active ? "highlight" : "",
      ) +
      t(
        "Premium is for your account. Sharing stays free.",
        "Premium für dein Konto. Teilen bleibt kostenlos.",
      ) +
      (active
        ? t(" Pay once, no subscription.", " Einmal zahlen, kein Abo.")
        : t(
            " Renews automatically every year until you cancel. " + policy,
            " Verlängert sich jedes Jahr automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Jahres aktiv.",
          )) +
      btn(
        active
          ? t("Buy Lifetime · €149.99", "Lifetime kaufen · 149,99 €")
          : t("Subscribe · €24.99 / year", "Jährlich abschließen · 24,99 €"),
        active ? "life" : "buy",
      ) +
      restore() +
      t(
        "Details · Terms · EULA · Privacy",
        "Details · AGB · EULA · Datenschutz",
      ) +
      (active ? help() : "")
    );
  }
  const promise = t(
    "Connect your own AI assistant to update any of your lists. Assistant not included.",
    "Verbinde deinen KI-Assistenten, um alle deine Listen zu bearbeiten. KI-Assistent nicht enthalten.",
  );
  function timeline(first, last) {
    return box(
      '<div class="track"><div>' +
        first +
        "</div><div>" +
        last +
        "</div></div>",
    );
  }
  const pass = (label, sub) =>
    box(
      art("pickle", 128) +
        t(
          "<small>Snacklist Premium · Yearly</small>",
          "<small>Snacklist Premium · Jährlich</small>",
        ) +
        (label === t("Cancelled", "Gekündigt")
          ? title(label)
          : "<h2>" + label + "</h2>") +
        sub,
      "pass",
    );
  function receipt(label, sub) {
    return box(
      "<small>App Store · Snacklist Premium</small>" +
        title(label) +
        "<hr>" +
        (state >= 2
          ? t("Last yearly payment · €24.99", "Letzte Jahreszahlung · 24,99 €")
          : t("Yearly plan · ", "Jahresabo · ") + year) +
        "<hr>" +
        sub,
      "receipt",
    );
  }
  function success() {
    const renewal = t("Renews on " + date, "Verlängert sich am " + date);
    const message = t("Welcome to Premium!", "Willkommen bei Premium!");
    const paid = t("Paid €24.99 incl. VAT", "24,99 € bezahlt, inkl. MwSt.");
    const detail = year + " · " + renewal;
    const hero = [
      "",
      pass(message, detail) +
        t(
          "<p>Thanks for supporting Snacklist. Your plan covers all your lists.</p>",
          "<p>Danke, dass du Snacklist unterstützt. Premium gilt für alle deine Listen.</p>",
        ),
      "<center>" +
        art("dinner", 144) +
        t(
          "<h2>A year of Premium!</h2></center>",
          "<h2>Ein Jahr Premium!</h2></center>",
        ) +
        timeline(
          t("<b>8 Jan 2027 · Today</b><br>", "<b>08.01.2027 · Heute</b><br>") +
            paid +
            t(" · Yearly Premium", " · Premium-Jahresabo"),
          "<b>" +
            renewal +
            "</b><br>" +
            year +
            t(" automatically", " automatisch"),
        ),
      t(
        "<h2>Premium is active!</h2>Try your first recipe with your own AI assistant. Assistant not included.",
        "<h2>Premium ist aktiv!</h2>Probiere dein erstes Rezept mit deinem eigenen KI-Assistenten aus. KI-Assistent nicht enthalten.",
      ) +
        example() +
        box(t("Yearly · ", "Jährlich · ") + year + "<br>" + renewal),
      "<center>" +
        art("pickle", 112) +
        t(
          "<h2>Thanks for subscribing!</h2></center>",
          "<h2>Danke für dein Abo!</h2></center>",
        ) +
        receipt(paid, renewal),
      box(
        art("connect-front", 160) +
          t(
            "<h2>You’re all set!</h2>Snacklist Premium · Yearly<br>",
            "<h2>Geschafft!</h2>Snacklist Premium · Jährlich<br>",
          ) +
          detail,
        "pass",
      ) +
        t(
          "Your lists are ready to connect to your own AI assistant. Assistant not included.",
          "Du kannst deine Listen jetzt mit deinem KI-Assistenten verbinden. KI-Assistent nicht enthalten.",
        ),
    ][n];
    return (
      '<div class="celebrate">' +
      hero +
      "</div><small>" +
      policy +
      "</small>" +
      (n === 5
        ? manage() + btn(t("Back to list", "Zurück zur Liste"), "list", "link")
        : btn(
            n === 3
              ? t("Try the example", "Beispiel ausprobieren")
              : t("Back to list", "Zurück zur Liste"),
            n === 3 ? "demo" : "list",
          ) +
          btn(
            t("Manage or cancel subscription", "Abo verwalten oder kündigen"),
            "center",
            "link manage",
          ))
    );
  }
  function plan() {
    const off = state === 2,
      expired = state === 3;
    const status = expired
      ? t("Expired", "Abgelaufen")
      : off
        ? t("Cancelled", "Gekündigt")
        : t("Active", "Aktiv");
    const when = expired
      ? t("Ended on 8 Jan 2027", "Am 08.01.2027 abgelaufen")
      : off
        ? t("Ends on " + date, "Läuft am " + date + " aus")
        : t("Renews on " + date, "Verlängert sich am " + date);
    const cost = expired
      ? t("Previous plan · Yearly", "Bisheriger Tarif · Jährlich")
      : off
        ? t("Yearly · No further charge", "Jährlich · Keine weitere Abbuchung")
        : year;
    const note = expired
      ? t(
          "You’re on Free. You can still share your lists.",
          "Du nutzt die kostenlose Version. Deine Listen kannst du weiterhin teilen.",
        )
      : off
        ? t(
            "Keep using Premium until then. You won’t be billed again.",
            "Bis dahin kannst du Premium weiter nutzen. Es wird nichts mehr abgebucht.",
          )
        : t(
            "Apple bills you automatically each year.",
            "Apple bucht den Betrag jährlich automatisch ab.",
          );
    const summary = [
      "",
      pass(
        status,
        (expired
          ? t("Previous plan", "Bisheriger Tarif")
          : off
            ? t("No further charge", "Keine weitere Abbuchung")
            : cost) +
          "<br><b>" +
          when +
          "</b>",
      ),
      title(t("Yearly · ", "Jährlich · ") + status) +
        timeline(
          expired
            ? t("Previous plan expired", "Bisheriges Abo abgelaufen")
            : t("8 Jan 2027 · Paid €24.99", "08.01.2027 · 24,99 € bezahlt"),
          "<b>" + when + "</b><br>" + cost,
        ),
      title(t("Your assistant access", "Zugriff für KI-Assistenten")) +
        box(
          "<small>Premium · " + status + "</small>" + title(when) + cost,
          "highlight",
        ),
      receipt(status, when),
      title(status) + "<b>" + when + "</b><br>" + cost,
    ][n];
    const offer = box(
      title(t("Prefer a one-time purchase?", "Lieber einmal zahlen?")) +
        "Premium Lifetime · " +
        lifetime +
        t(
          " incl. VAT. No subscription. Pay now for this account. Unused time isn’t automatically refunded.",
          " inkl. MwSt. Kein Abo. Du zahlst jetzt für dieses Konto. Ungenutzte Zeit wird nicht automatisch erstattet.",
        ) +
        btn(t("Review Lifetime", "Lifetime ansehen"), "life", "secondary"),
      "highlight",
    );
    return (
      summary +
      "<p>" +
      note +
      "</p>" +
      (expired
        ? store() + restore()
        : (off
            ? btn(t("View subscription", "Abo verwalten"), "center")
            : manage()) +
          t(
            "<small>Apple handles subscription changes.</small>",
            "<small>Änderungen am Abo laufen über Apple.</small>",
          )) +
      (off ? offer : "") +
      (n === 3 && !expired
        ? box(
            art("connect-front", 80) +
              title(t("Integrations & Access", "Integrationen & Zugänge")) +
              btn(
                t(
                  "How to connect an assistant",
                  "So verbindest du einen Assistenten",
                ),
                "demo",
                "link",
              ),
          )
        : "") +
      (n === 4
        ? t(
            "<details><summary>Billing and refunds</summary>Find receipts in App Store purchase history.",
            "<details><summary>Abrechnung und Erstattungen</summary>Belege findest du in der Einkaufsstatistik des App Store.",
          ) +
          help() +
          "</details>"
        : help())
    );
  }
  function more(subscriber = false) {
    const symbols = [
      "M4 20v-2a8 6 0 0 1 16 0v2 M16 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
      "M12 21 3 12C-3 4 7 0 12 7c5-7 15-3 9 5Z",
      "M8 3v5m8-5v5M5 8h14v4a7 7 0 0 1-14 0ZM12 19v3",
      "M3 6h9m4 0h5M3 12h3m4 0h11M3 18h10m4 0h4M12 4h4v4h-4zM6 10h4v4H6zM13 16h4v4h-4z",
      "M4 17h16l-2-4V9a6 6 0 1 0-12 0v4zM10 20h4",
      "M4 20V9m8 11V4m8 16v-7",
    ];
    const glyph = (c) => {
      const path = symbols[["◎", "♡", "↗", "⚙", "◷", "◫"].indexOf(c)];
      return path
        ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
        : c;
    };
    const row = (icon, text, h = "") =>
      `<div class="row"><i>${glyph(icon)}</i><div>${text}${h ? "<small>" + h + "</small>" : ""}</div><b>›</b></div>`;
    const group = (s) => box(s, "group");
    const account = row("◎", t("Account", "Konto"));
    const promo = [
      "",
      art("pickle", 80) +
        title(t("Get Snacklist Premium", "Hol dir Snacklist Premium")) +
        t(
          "Connect your own AI assistant · ",
          "Verbinde deinen KI-Assistenten · ",
        ) +
        year,
      title("Premium · " + year) +
        t(
          "Renews yearly. Cancel in Apple Subscriptions.",
          "Jährliche Verlängerung. Kündigung unter „Abonnements“ bei Apple.",
        ),
      art("dinner", 88) +
        title(t("Plan pizza night", "Plane einen Pizzaabend")) +
        t(
          "Preview Premium with your own AI assistant.",
          "So nutzt du Premium mit deinem eigenen KI-Assistenten.",
        ),
      title(t("Sharing stays free", "Teilen bleibt kostenlos")) +
        t(
          "Premium adds assistant connections for ",
          "Mit Premium verbindest du deinen KI-Assistenten für ",
        ) +
        year +
        ".",
      t("<b>Upgrade to Premium</b><br>", "<b>Zu Premium wechseln</b><br>") +
        year,
    ][n];
    const card =
      n && !subscriber
        ? btn(
            promo +
              "<strong>" +
              (n === 3
                ? t("See example", "Beispiel ansehen")
                : t("View plan", "Tarif ansehen")) +
              " ›</strong>",
            n === 3 ? "demo" : "buy",
            "promo",
          )
        : btn(row("♡", "Snacklist Premium"), "premium", "ordinary");
    return (
      (n === 1 && !subscriber ? card + group(account) : group(account + card)) +
      group(
        row(
          "↗",
          t("Integrations & Access", "Integrationen & Zugänge"),
          t("Assistants and connected apps", "Assistenten und verbundene Apps"),
        ),
      ) +
      group(
        row(
          "⚙",
          t("Settings", "Einstellungen"),
          t(
            "List colour, appearance and language",
            "Listenfarbe, Darstellung und Sprache",
          ),
        ) +
          row(
            "◷",
            t("Notifications & Reminders", "Benachrichtigungen & Erinnerungen"),
          ) +
          row("◫", t("Usage data", "Nutzungsdaten")),
      ) +
      group(
        row("?", t("Tips", "Tipps")) +
          row("✎", t("Send feedback", "Feedback senden")) +
          row("☆", t("Rate Snacklist", "Snacklist bewerten")) +
          row("ⓘ", t("Help", "Hilfe & Kontakt")),
      ) +
      group(
        [
          t("Imprint", "Impressum"),
          t("Privacy policy", "Datenschutzerklärung"),
          t("Terms", "Nutzungsbedingungen"),
          t("Apple EULA", "Lizenzvertrag von Apple (EULA)"),
          t("Licences", "Lizenzen"),
        ]
          .map((t) => row("·", t))
          .join(""),
      ) +
      group(row("↪", t("Sign out", "Abmelden")))
    );
  }
  function extra(page) {
    switch (page) {
      case "more":
        return more(state < 3);
      case "list":
        return (
          t("<h2>Shopping list</h2>", "<h2>Einkaufsliste</h2>") +
          box(
            ["milk", "eggs", "bread"]
              .map(
                (f) =>
                  '<div class="row">' +
                  art(f, 48) +
                  t(f, { milk: "Milch", eggs: "Eier", bread: "Brot" }[f]) +
                  "</div>",
              )
              .join(""),
          ) +
          btn(t("More", "Mehr"), "more")
        );
      case "demo":
        return (
          example() +
          box(
            title(t("Shopping list · Demo", "Einkaufsliste · Demo")) +
              [
                t("Pizza dough", "Pizzateig"),
                t("Tomatoes", "Tomaten"),
                "Mozzarella",
              ]
                .map(
                  (item) =>
                    '<label><input type="checkbox"> <span>' +
                    item +
                    "</span></label>",
                )
                .join(""),
          ) +
          promise +
          t(
            "<p>Open Integrations & Access to check compatibility and connect an assistant.</p>",
            "<p>Unter „Integrationen & Zugänge“ kannst du die Kompatibilität prüfen und einen Assistenten verbinden.</p>",
          ) +
          (state >= 3
            ? store()
            : btn(t("Back to list", "Zurück zur Liste"), "list"))
        );
      case "buy":
        return (
          title("Snacklist Premium") +
          promise +
          box(
            title(year + t(" incl. VAT", " inkl. MwSt.")) +
              t(
                "For your account. Renews automatically every year. ",
                "Für dein Konto. Verlängert sich jedes Jahr automatisch. ",
              ) +
              policy,
            "highlight",
          ) +
          btn(
            t("Preview Apple purchase", "Apple-Kauf in der Vorschau"),
            "checkout",
          ) +
          restore()
        );
      case "checkout":
        return (
          title(
            t("Apple purchase · Simulation", "Kauf bei Apple · Simulation"),
          ) +
          t(
            "Only a confirmed yearly purchase with active access leads to the welcome screen.",
            "Erst nach einem bestätigten Jahreskauf mit aktivem Zugang erscheint die Begrüßung.",
          ) +
          btn(
            t("Simulate confirmed purchase", "Bestätigten Kauf simulieren"),
            "success",
          )
        );
      case "life":
        return (
          title("Premium Lifetime") +
          lifetime +
          t(
            " incl. VAT for this account. No recurring fee. This purchase does not cancel any subscription or automatically refund unused time.",
            " inkl. MwSt. für dieses Konto. Keine laufenden Kosten. Der Kauf kündigt kein Abo. Ungenutzte Zeit wird nicht automatisch erstattet.",
          ) +
          btn(t("Preview Apple purchase", "Apple-Kauf in der Vorschau"), "stop")
        );
      case "center":
        return (
          title(t("Customer Center · Preview", "Customer Center · Vorschau")) +
          t(
            "RevenueCat manages the handoff. Apple confirms any changes.",
            "RevenueCat leitet dich weiter. Apple bestätigt alle Änderungen.",
          ) +
          btn(
            state === 2
              ? t(
                  "View in Apple Subscriptions",
                  "Abonnements bei Apple ansehen",
                )
              : t(
                  "Continue to Apple Subscriptions",
                  "Weiter zu den Abonnements bei Apple",
                ),
            "apple",
          ) +
          help()
        );
      case "apple":
        return (
          title(
            t("Apple Subscriptions · Handoff", "Abonnements · Weiter zu Apple"),
          ) +
          t(
            "In the Apple sheet, select Snacklist and confirm changes there. Returning alone doesn’t change your plan.",
            "Wähle bei Apple Snacklist aus und bestätige dort die Änderungen. Die Rückkehr allein ändert dein Abo nicht.",
          ) +
          btn(t("Return unchanged", "Ohne Änderung zurück"), "back") +
          (state === 2
            ? ""
            : btn(
                t(
                  "Simulate verified cancellation",
                  "Bestätigte Kündigung simulieren",
                ),
                "cancelled",
                "secondary",
              ))
        );
      case "restore":
        return (
          title(t("Restore purchases", "Kauf wiederherstellen")) +
          t(
            "RevenueCat would check the App Store receipt for this account.",
            "RevenueCat würde den App-Store-Beleg für dieses Konto prüfen.",
          )
        );
      case "refund":
        return (
          title(t("Refund help", "Hilfe zur Erstattung")) +
          t(
            "To request a refund for an Apple purchase, visit reportaproblem.apple.com. Apple reviews the request.",
            "Beantrage eine Erstattung für deinen Apple-Kauf auf reportaproblem.apple.com. Apple prüft den Antrag.",
          )
        );
      case "stop":
        return (
          title(t("Apple confirmation", "Bestätigung durch Apple")) +
          t(
            "Simulation ends here. No payment taken.",
            "Hier endet die Simulation. Es wurde nichts abgebucht.",
          )
        );
    }
  }

  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const options = [
    labels,
    screens,
    [t("Light", "Hell"), t("Dark", "Dunkel")],
    ["100%", "310%"],
    ["English", "Deutsch"],
  ];
  $("#controls").innerHTML = options
    .map(
      (set, i) =>
        "<div>" +
        set
          .map(
            (label, j) =>
              `<button data-set="${i}" data-index="${j}" aria-pressed="${[n, state, +dark, +large, +de][i] === j}">${label}</button>`,
          )
          .join("") +
        "</div>",
    )
    .join("");
  history.replaceState(
    null,
    "",
    "?o=" +
      names[n].toLowerCase() +
      "&s=" +
      state +
      "&theme=" +
      (dark ? "dark" : "light") +
      "&text=" +
      (large ? 310 : 100) +
      "&lang=" +
      (de ? "de" : "en"),
  );
  $("#intro").innerHTML =
    "<small>" +
    labels[n] +
    " / " +
    screens[state] +
    "</small><h2>" +
    concepts[n][0] +
    "</h2>" +
    concepts[n][1];
  const phone = $(".phone");
  phone.classList.toggle("large", large);
  const menu = page === "more" || (!page && state === 4);
  const body = page
    ? extra(page)
    : !n
      ? today()
      : state === 4
        ? more()
        : state === 0
          ? success()
          : plan();
  phone.innerHTML =
    '<div class="status">9:41 <span>▴▴▴ &nbsp; ◒ &nbsp; ▰</span></div><div class="scroll"><article>' +
    (menu || page === "list"
      ? ""
      : '<div class="bar">' +
        btn("‹", page ? "back" : "more", "back") +
        "Snacklist Premium</div>") +
    body +
    "</article></div><nav>" +
    btn(
      t("☷ &nbsp; List", "☷ &nbsp; Liste"),
      "list",
      page === "list" ? "selected" : "",
    ) +
    btn(
      t("☰ &nbsp; More", "☰ &nbsp; Mehr"),
      "more",
      page !== "list" ? "selected" : "",
    ) +
    "</nav>";
  $(".back")?.setAttribute("aria-label", t("Back", "Zurück"));
  $(".scroll").scrollTop = 0;
  $(".scroll").tabIndex = 0;
  $("#results").innerHTML =
    t(
      "<table><thead><tr><th>Plan</th><th>Taps</th><th>Date / €</th><th>Lifetime¹</th><th>Height</th><th>Clips</th></tr></thead><tbody>",
      "<table><thead><tr><th>Variante</th><th>Schritte</th><th>Datum / €</th><th>Lifetime¹</th><th>Höhe</th><th>Beschnitt</th></tr></thead><tbody>",
    ) +
    rows
      .map(
        (r, i) =>
          `<tr class="${i === n ? "current" : ""}"><td><button data-set="0" data-index="${i}">${labels[i]}</button></td><td>${r.taps}</td><td>${de ? r.visible.replaceAll("Y", "J") : r.visible}</td><td>${r.only ? t("Yes", "Ja") : t("No", "Nein")}</td><td>${r.heights[state].join(" / ")}</td><td>${r.clips}</td></tr>`,
      )
      .join("") +
    t(
      "</tbody></table><small>¹ Only after cancellation. Heights show ",
      "</tbody></table><small>¹ Nur nach Kündigung. Höhe für ",
    ) +
    screens[state] +
    ".</small>";
}
let page = "";
function go(target) {
  if (target === "cancelled" || target === "success") {
    state = target === "success" ? 0 : 2;
    page = "";
  } else if (target === "premium") {
    page = state >= 3 ? "buy" : "";
    if (state < 2) state = 1;
  } else page = target === "back" ? "" : target;
  render();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.go) return go(b.dataset.go);
  const j = +b.dataset.index;
  switch (+b.dataset.set) {
    case 0:
      n = j;
      break;
    case 1:
      state = j;
      break;
    case 2:
      dark = !!j;
      break;
    case 3:
      large = !!j;
      break;
    case 4:
      de = !!j;
      break;
  }
  if (+b.dataset.set < 2) page = "";
  render();
});
render();
