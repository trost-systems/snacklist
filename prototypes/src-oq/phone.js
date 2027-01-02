const { group, burst, signup } = op;
const tools = ["ChatGPT", "Claude", "Alexa", "Siri"];
const picked = () =>
  s.tools.filter((x) => !s.connected.includes(x)).join(", ") ||
  t("Alexa or AI assistants", "Alexa oder KI-Assistenten");
const suggestions = () =>
  de
    ? [
        "REWE",
        "EDEKA",
        "Aldi",
        "Lidl",
        "dm",
        "Kaufland",
        "Penny",
        "Rossmann",
        "Netto",
      ]
    : [
        "Trader Joe's",
        "Costco",
        "Whole Foods",
        "Kroger",
        "Walmart",
        "Target",
        "Aldi",
      ];
const norm = (x) => x.trim().toLowerCase().replace(/['’]/g, "");

function choose(x) {
  const name = x.trim();
  toggle(s.shops, s.shops.find((y) => norm(y) === norm(name)) || name);
  s.query = "";
}
function results() {
  const q = norm(s.query);
  const options = new Set([...s.shops, ...suggestions()]);
  if (q) {
    for (const x of options) if (!norm(x).includes(q)) options.delete(x);
    for (const { name, aliases } of stores) {
      if ([name, ...(aliases || [])].some((x) => norm(x).includes(q)))
        options.add(name);
    }
  }
  return [...options]
    .map((x) => btn("shop", esc(x), x, s.shops.includes(x)))
    .join("");
}
function content() {
  switch (step) {
    case "entry":
    case "who":
      return op.content();
    case "tools":
      return (
        title(t("Which tools do you use?", "Welche Tools nutzt du?")) +
        "<p>" +
        t(
          "Pick any that apply, or just continue.",
          "Wähle alle passenden aus oder geh direkt weiter.",
        ) +
        '</p><div class="choices">' +
        tools
          .map((x) =>
            btn(
              "tool",
              x + "<span>" + (s.tools.includes(x) ? "✓" : "○") + "</span>",
              x,
              s.tools.includes(x),
            ),
          )
          .join("") +
        "</div>"
      );
    case "follow":
      return (
        art("sprig-full", 108) +
        title(t("Connect later", "Später verbinden")) +
        "<p>" +
        t(
          "After onboarding, you can connect ",
          "Nach dem Einstieg kannst du ",
        ) +
        picked() +
        t(
          " in More to add items to your list.",
          " unter Mehr verbinden und so Artikel hinzufügen.",
        ) +
        "</p>"
      );
    case "stores":
      return (
        title(t("Where do you usually shop?", "Wo kaufst du meistens ein?")) +
        `<div class="pair"><input id="store" aria-label="${t("Store", "Laden")}" placeholder="${t("Find or add a store", "Laden suchen oder hinzufügen")}" value="${esc(s.query)}">${primary("custom", "+")}</div><div id="results" class="wrap">${results()}</div>`
      );
    case "labor":
      return (
        art("pickle", 80) +
        title(t("Making it yours", "Deine Liste entsteht")) +
        [
          [
            t("Setting up your list", "Liste einrichten"),
            s.items.length +
              " " +
              t(s.items.length === 1 ? "item" : "items", "Artikel"),
          ],
          [
            t(
              s.shops.length
                ? "Saving store preferences"
                : "Keeping stores optional",
              s.shops.length ? "Läden merken" : "Läden offenlassen",
            ),
            s.shops.map(esc).join(", "),
          ],
          [
            t("Weekly reminder", "Wöchentliche Erinnerung"),
            s.remind ? od.when() : t("Off", "Aus"),
          ],
          [
            s.who
              ? t("Personalizing for ", "Anpassen für ") + group()
              : t(
                  "Personalizing your layout",
                  "Persönliche Ansicht einrichten",
                ),
            "",
          ],
        ]
          .map(
            ([x, y]) =>
              `<div class="task"><b>○</b><div>${x}<small>${y}</small></div></div>`,
          )
          .join("")
      );
    case "pay":
      return pay();
    case "juice":
      return (
        burst() +
        title(t("Welcome to Premium!", "Willkommen bei Premium!")) +
        "<p>" +
        t(
          "Create unlimited lists. Everyone sees changes as they happen.",
          "Erstelle unbegrenzt Listen. Alle sehen Änderungen in Echtzeit.",
        ) +
        "</p>"
      );
    case "signup":
      return (
        art("bag", 96) +
        (s.wants
          ? title(t("Sign up first", "Zuerst anmelden")) +
            "<p>" +
            t(
              "We need an account to link the invitation to you and share your list.",
              "Wir brauchen ein Konto, um die Einladung mit dir zu verknüpfen und deine Liste zu teilen.",
            ) +
            "</p>"
          : title(t("Create an account?", "Konto erstellen?")) +
            "<p>" +
            t("With an account you can", "Mit einem Konto kannst du") +
            "</p><ul>" +
            t(
              [
                "Use your list across devices",
                "Keep your lists backed up",
                "Connect Alexa and AI assistants",
              ],
              [
                "Deine Liste auf mehreren Geräten nutzen",
                "Deine Listen sichern",
                "Alexa und KI-Assistenten verbinden",
              ],
            )
              .map((x) => "<li>" + x + "</li>")
              .join("") +
            "</ul>")
      );
    case "invite":
      if (!s.signed)
        return (
          art("sprig-full", 118) +
          title(
            t("Invite ", "Möchtest du ") +
              group() +
              t(" to your list?", " einladen?"),
          ) +
          primary("decision", t("Yes, invite", "Ja, einladen"), 1) +
          btn("decision", t("No thanks", "Nein danke"), 0)
        );
      return (
        art("sprig-full", 98) +
        title(t("Invite ", "Einladung für ") + group()) +
        "<p>" +
        t("Share access to your shopping list.", "Teile deine Einkaufsliste.") +
        "</p>" +
        primary("send", t("Send invitation", "Einladung senden")) +
        btn("later", t("Later", "Später"))
      );
    case "consent":
      return (
        title(t("Help improve onboarding?", "Den Einstieg verbessern?")) +
        "<p>" +
        t(
          "May Snacklist (Peter Trost) save your answers to improve onboarding?",
          "Darf Snacklist (Peter Trost) deine Antworten speichern, um den Einstieg zu verbessern?",
        ) +
        "</p><p>" +
        t(
          "This covers who you shop with, where and when you shop, how you found us and which tools you use. We never save grocery items for this.",
          "Dazu gehört, mit wem, wo und wann du einkaufst, wie du uns gefunden hast und welche Tools du nutzt. Artikel speichern wir dafür nie.",
        ) +
        "</p><p>" +
        t(
          "If you sign in now or later, we can link your answers to your account. You can turn this off anytime in Settings.",
          "Wenn du dich jetzt oder später anmeldest, können wir die Antworten mit deinem Konto verknüpfen. Du kannst das jederzeit in den Einstellungen ausschalten.",
        ) +
        "</p><details><summary>" +
        t("Privacy Policy § 9", "Datenschutz § 9") +
        "</summary><p>" +
        c.r2Policy +
        " " +
        c.r2Refusal +
        "</p></details>"
      );
    case "welcome":
      return (
        '<div class="party">' +
        burst() +
        art("dinner", 154) +
        "</div>" +
        title(t("You’re all set!", "Alles bereit!")) +
        "<p>" +
        t(
          "Welcome to Snacklist. Your first list is ready.",
          "Willkommen bei Snacklist. Deine erste Liste ist fertig.",
        ) +
        "</p><p>" +
        t(
          "Have an idea? Send us feedback anytime from More.",
          "Eine Idee? Schick uns jederzeit Feedback unter Mehr.",
        ) +
        "</p>"
      );
    default:
      return od.screen();
  }
}

function activation() {
  if (s.dismissed) return "";
  const complete = (s.tools.length ? s.tools : tools).every((x) =>
    s.connected.includes(x),
  );
  const tasks = t(
    ["Add an item", "Edit an item", "Tick an item off"],
    ["Artikel hinzufügen", "Artikel bearbeiten", "Artikel abhaken"],
  );
  const connect = t("Connect later", "Später verbinden");
  const heading = t("Next steps", "Nächste Schritte");
  const content =
    o === 1
      ? "<b>" +
        heading +
        "</b>" +
        [...tasks, ...(complete ? [] : [connect + " · " + picked()])]
          .map(
            (x, i) =>
              "<div>" +
              ([s.added, s.changed, s.ticked][i] ? "✓ " : "○ ") +
              x +
              "</div>",
          )
          .join("")
      : o === 2
        ? "<b>" +
          heading +
          "</b><div>" +
          (complete
            ? tasks.join(" · ")
            : t(
                "Add, edit and tick off items. Later, connect ",
                "Artikel hinzufügen, bearbeiten und abhaken. Später verbinden · ",
              ) +
              picked() +
              ".") +
          "</div>"
        : "<b>" +
          t("On your list", "Auf deiner Liste") +
          "</b><div>" +
          t(
            "Add, edit and tick off items",
            "Artikel hinzufügen, bearbeiten und abhaken",
          ) +
          "</div>" +
          (complete ? "" : "<b>" + connect + "</b><div>" + picked() + "</div>");
  return (
    '<section class="activation">' +
    `<button data-act="dismiss" aria-label="${t("Dismiss", "Ausblenden")}">×</button>` +
    content +
    (s.deferred && !complete
      ? btn("setup", t("Set up tools", "Tools einrichten"))
      : "") +
    "</section>"
  );
}
function listItems() {
  if (!s.items.length) return rows();
  return (
    '<div class="choices">' +
    s.items
      .map((x, i) =>
        s.editing === i
          ? `<div class="pair"><input id="rename" aria-label="${c.tripItemName}" value="${esc(s.draft)}">${primary("apply", "✓")}</div>`
          : `<div class="item">${btn("tick", od.marketIcon(x) + "<span>" + esc(x) + "</span>" + (s.done.includes(i) ? "✓" : "○"), i, s.done.includes(i))}${btn("rename", t("Edit", "Ändern"), i)}</div>`,
      )
      .join("") +
    "</div>"
  );
}
function app() {
  const invite =
    s.who && !s.sent ? btn("invite", t("＋ Invite", "＋ Einladen")) : "";
  return `<div class="surface app"><div class="bar">${btn("switch", c.listMain + " ⌄")}${btn("edit", s.edit ? t("Done", "Fertig") : t("Edit", "Anpassen"))}</div><div class="scroll">
 ${s.switching ? btn("switch", "✓ " + c.listMain) : ""}
 ${
   s.tab || s.edit
     ? title(s.edit ? c.listMain : t("More", "Mehr")) +
       btn("manage", t("Stores", "Läden"), "stores") +
       invite +
       "<details " +
       (s.showTools ? "open" : "") +
       "><summary>" +
       t("Set up tools", "Tools einrichten") +
       "</summary>" +
       tools
         .map((x) => btn("connect", x, x, s.connected.includes(x)))
         .join("") +
       "</details>" +
       '<a href="mailto:support@snacklist.app">Feedback</a>'
     : listItems() + activation() + invite
 }
 </div>
 ${!s.tab && !s.edit ? op.composer().replace(t("6 eggs, 2x milk, ...", "6 Eier, 2x Milch, ..."), t("What do you need?", "Was brauchst du?")) : ""}
<div class="tabs">${btn("tab", '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 3h3l3 13h12l3-10H5M8 20h2m7 0h2"/></svg> ' + t("List", "Liste"), 0, !s.tab)}${btn("tab", "☰ " + t("More", "Mehr"), 1, !!s.tab)}</div></div>`;
}
function phone(i) {
  if (step === "list") return app();
  const head =
    step === "pay"
      ? `<div class="payhead">${art("pickle", 38)} Snacklist Premium<button data-act="close" aria-label="${t("Close", "Schließen")}">×</button></div>`
      : i >= 0 && i < 8
        ? `<div class="bar">${i ? btn("back", "‹ " + t("Back", "Zurück")) : art("pickle", 38)}<b>Snacklist</b><span>${s.manage ? "" : i + 1 + " / 8"}</span></div><div class="track"><div style="width:${((i + 1) * 100) / 8}%"></div></div>`
        : "";
  const foot = () => {
    switch (step) {
      case "follow":
        if (o === 2) return primary("next", c.onboardingNext);
        return (
          primary(
            "follow",
            o === 1
              ? t("Set up after onboarding", "Nach dem Einstieg einrichten")
              : t("Remind me after setup", "Nach der Einrichtung erinnern"),
            1,
          ) +
          btn(
            "follow",
            o === 1 ? t("Skip", "Überspringen") : t("Not now", "Jetzt nicht"),
            0,
          )
        );
      case "tools":
      case "entry":
      case "stores":
        return primary("next", c.onboardingNext + " →");
      case "heard":
        return btn("heard", c.skipStores, "skip");
      case "pay":
        return op.buy();
      case "juice":
        return primary("next", c.onboardingNext);
      case "signup":
        return signup() + btn("later", t("Later", "Später"));
      case "consent":
        return (
          btn("consent", t("Accept", "Zustimmen"), 1) +
          btn("consent", t("Decline", "Ablehnen"), 0)
        );
      case "welcome":
        return primary("open", t("Open my list", "Meine Liste öffnen"));
      case "labor":
        if (inspect) return primary("next", c.onboardingNext);
    }
  };
  const dock = foot();
  return (
    '<div class="surface">' +
    head +
    '<div class="scroll">' +
    content() +
    "</div>" +
    (dock ? "<footer>" + dock + "</footer>" : "") +
    "</div>"
  );
}
