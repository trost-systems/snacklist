const audience = () =>
  t(
    ["Just me", "Partner / spouse", "Family", "Roommates / friends", "Club"],
    [
      "Nur ich",
      "Partner:in / Ehepartner:in",
      "Familie",
      "WG / Freunde",
      "Verein",
    ],
  );
const group = () =>
  t(
    [
      "",
      "your partner",
      "your family",
      "your roommates or friends",
      "your club",
    ],
    [
      "",
      "deine:n Partner:in",
      "deine Familie",
      "deine WG oder Freunde",
      "deinen Verein",
    ],
  )[s.who];
const signup = () =>
  primary("signup", t("Simulate sign up", "Anmeldung simulieren"));
function composer() {
  return `<div class="composer"><div class="pair"><input autocomplete="off" aria-label="${c.tripItemName}" value="${esc(s.raw)}" placeholder="${t("6 eggs, 2x milk, ...", "6 Eier, 2x Milch, ...")}">${primary("add", "+")}</div><div id="matches"></div>
${
  step === "entry"
    ? `<div class="staples"><b>${t("Quick picks", "Schnellauswahl")}</b><div class="wrap">${baseline
        .groceries()
        .slice(0, 6)
        .map((x) => btn("quick", od.marketIcon(x) + x, x))
        .join("")}</div></div>`
    : ""
}</div>`;
}
const norm = (x) => x.trim().toLowerCase().replace(/['’]/g, "");
const known = (x) => stores.find((r) => norm(r.name) === norm(x));
function choose(x) {
  const name = known(x)?.name || x.trim();
  toggle(s.shops, s.shops.find((y) => norm(y) === norm(name)) || name);
  s.query = "";
}
function results() {
  const q = norm(s.query);
  const options = stores.filter((x) =>
    q
      ? [x.name, ...(x.aliases || [])].some((y) => norm(y).includes(q))
      : !!x.us !== de,
  );
  return options
    .map(({ name }) =>
      btn(
        "shop",
        (s.shops.includes(name) ? "✓ " : "＋ ") + esc(name),
        name,
        s.shops.includes(name),
      ),
    )
    .join("");
}
function badges(remove = false) {
  return s.shops
    .map((x) => {
      const url = known(x)?.url;
      const link =
        url || (x === "Trader Joe's" ? "https://www.traderjoes.com/" : "");
      return `<span class="badge">${link ? `<a href="${link}" target="_blank" rel="noopener noreferrer">${esc(x)} · ${url ? t("App linked", "App verknüpft") : "Web"}</a>` : esc(x)}${remove ? btn("shop", "×", x) : ""}</span>`;
    })
    .join("");
}
function progress() {
  let index = 0;
  const tasks = main.querySelectorAll(".task");
  function tick() {
    if (index === 4) {
      if (!inspect) return advance();
      return;
    }
    const row = tasks[index++];
    row.classList.add("ready");
    row.querySelector("b").textContent = "✓";
    if (row.offsetTop + row.offsetHeight > row.parentElement.clientHeight)
      row.parentElement.scrollTop =
        row.offsetTop + row.offsetHeight - row.parentElement.clientHeight + 12;
    timer = setTimeout(tick, 820);
  }
  tick();
}
function burst() {
  return (
    '<div class="burst">' +
    Array.from({ length: 18 }, (_, i) => '<i style="--i:' + i + '"></i>').join(
      "",
    ) +
    "<strong>✓</strong></div>"
  );
}
function content() {
  switch (step) {
    case "entry":
      return (
        '<div class="intro">' +
        title(t("What’s on your list?", "Was steht auf deiner Liste?")) +
        art("bag", 94) +
        "</div>" +
        composer() +
        (s.items.length
          ? '<div class="choices">' +
            s.items
              .map((x, i) =>
                btn(
                  "remove",
                  od.marketIcon(x) + "<span>" + esc(x) + "</span><b>×</b>",
                  i,
                ),
              )
              .join("") +
            "</div>"
          : "<small>" +
            t(
              "Use commas to add several items at once.",
              "Trenne mehrere Artikel mit Kommas.",
            ) +
            "</small>")
      );
    case "who":
      return (
        title(t("Who do you shop with?", "Mit wem kaufst du ein?")) +
        '<div class="choices">' +
        audience()
          .map((x, i) => btn("who", x + "<span>›</span>", i, s.who === i))
          .join("") +
        "</div>"
      );
    case "stores":
      return (
        title(t("Where do you usually shop?", "Wo kaufst du meistens ein?")) +
        `<div class="pair"><input id="store" aria-label="${t("Store", "Laden")}" placeholder="${t("Find or add a store", "Laden suchen oder hinzufügen")}" value="${esc(s.query)}">${primary("custom", "+")}</div><div class="wrap">${badges(true)}</div><div id="results" class="wrap">${results()}</div>`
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
                ? "Linking your stores"
                : "Keeping stores optional",
              s.shops.length ? "Läden verknüpfen" : "Läden offenlassen",
            ),
            s.shops.map(esc).join(", "),
          ],
          [
            t("Weekly reminder", "Wöchentliche Erinnerung"),
            s.remind ? od.when() : t("Off", "Aus"),
          ],
          [
            s.who
              ? t("Setting up sharing for ", "Teilen einrichten für ") + group()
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
        "</p>" +
        (s.who
          ? t("Sign up to invite ", "Melde dich an und lade ") +
            group() +
            t(".", " ein.")
          : "")
      );
    case "signup":
      return (
        art("bag", 96) + title(t("Sign up to share", "Zum Teilen anmelden"))
      );
    case "invite":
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
          "This covers who you shop with, where and when you shop, and how you found us. We never save grocery items or invite codes for this.",
          "Dazu gehört, mit wem, wo und wann du einkaufst und wie du uns gefunden hast. Artikel und Einladungscodes speichern wir dafür nie.",
        ) +
        "</p><p>" +
        t(
          "If you sign in now or later, we link these answers to your account. You can turn this off anytime in Settings.",
          "Wenn du dich jetzt oder später anmeldest, verknüpfen wir die Antworten mit deinem Konto. Du kannst das jederzeit in den Einstellungen ausschalten.",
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
        art("dinner", 154) +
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
function app() {
  const invite = s.who
    ? btn(
        "invite",
        s.sent ? t("✓ Invited", "✓ Eingeladen") : t("＋ Invite", "＋ Einladen"),
      )
    : "";
  return `<div class="surface app"><div class="bar">${btn("switch", c.listMain + " ⌄")}${btn("edit", t("Edit", "Anpassen"))}</div><div class="scroll">
${s.switching ? '<div class="wrap">' + btn("switch", "✓ " + c.listMain) + invite + "</div>" : ""}
${
  s.tab || s.edit
    ? title(t("More", "Mehr")) +
      btn("manage", t("Stores", "Läden"), "stores") +
      btn("manage", t("Reminder", "Erinnerung"), "day") +
      "<p>" +
      t("Feedback", "Feedback") +
      ' · <a href="mailto:support@snacklist.app">support@snacklist.app</a></p>'
    : '<div class="wrap">' +
      badges() +
      (s.remind ? btn("manage", "◷ " + od.when(), "day") : "") +
      invite +
      "</div>" +
      rows()
}
${s.signed ? "<small>✓ " + t("Signed in", "Angemeldet") + "</small>" : btn("signup", t("Simulate sign up", "Anmeldung simulieren"))}</div>
${!s.tab && !s.edit ? composer() : ""}
<div class="tabs">${btn("tab", '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 3h3l3 13h12l3-10H5M8 20h2m7 0h2"/></svg> ' + t("List", "Liste"), 0, !s.tab)}${btn("tab", "☰ " + t("More", "Mehr"), 1, !!s.tab)}</div></div>`;
}
function phone(i) {
  if (step === "list") return app();
  const head =
    step === "pay"
      ? `<div class="payhead">${art("pickle", 38)} Snacklist Premium<button data-act="close" aria-label="${t("Close", "Schließen")}">×</button></div>`
      : i >= 0 && i < 6
        ? `<div class="bar">${i ? btn("back", "‹ " + t("Back", "Zurück")) : art("pickle", 38)}<b>Snacklist</b><span>${s.manage ? "" : i + 1 + " / 6"}</span></div><div class="track"><div style="width:${((i + 1) * 100) / 6}%"></div></div>`
        : "";
  const foot = () => {
    switch (step) {
      case "entry":
      case "stores":
        return primary("next", c.onboardingNext + " →");
      case "heard":
        return btn("heard", c.skipStores, "skip");
      case "pay":
        return buy();
      case "juice":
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
