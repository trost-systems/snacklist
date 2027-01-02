const { btn, primary, art, title, esc, rows, toggle } = od;
const audience = () =>
  t(
    ["Just me", "Partner", "Family", "Roommates or friends"],
    ["Nur ich", "Partner:in", "Familie", "WG oder Freunde"],
  );
const group = () =>
  t(
    ["", "your partner", "your family", "your roommates or friends"],
    [
      "",
      "deinem Partner oder deiner Partnerin",
      "deiner Familie",
      "deiner WG oder Freunden",
    ],
  )[s.who];
const promptText = () =>
  t(
    "Invite " + group() + "?",
    [
      "",
      "Partner:in einladen?",
      "Familie einladen?",
      "WG oder Freunde einladen?",
    ][s.who],
  );
function invite() {
  if (s.invited)
    return (
      '<div class="strip">' +
      t("Invitation prepared", "Einladung vorbereitet") +
      "</div>"
    );
  return (
    '<div class="invite">' +
    (step === "invite"
      ? art("dinner", 135) + title(promptText())
      : "<b>" + promptText() + "</b>") +
    (o === 4
      ? btn("invite", t("Invite", "Einladen"))
      : "<p>" +
        t(
          "See changes as you shop together.",
          "Seht Änderungen beim Einkaufen sofort.",
        ) +
        "</p>" +
        btn("invite", t("Prepare invitation", "Einladung vorbereiten"))) +
    (step === "invite" ? "" : btn("dismiss", t("Later", "Später"))) +
    "</div>"
  );
}
function listView() {
  const first = step === "entry";
  return (
    (first
      ? '<div class="intro">' +
        art("bag", 94) +
        title(t("What’s on your list?", "Was steht auf deiner Liste?")) +
        "</div>"
      : title(c.listMain)) +
    (!first && s.who && [2, 4].includes(o) && !s.dismissed ? invite() : "") +
    '<div class="composer"><div class="pair"><input autocomplete="off" aria-label="' +
    c.tripItemName +
    '" value="' +
    esc(s.raw) +
    '" placeholder="' +
    t("6 eggs, 2x milk, ...", "6 Eier, 2x Milch, ...") +
    '">' +
    primary("add", "+") +
    '</div><div id="matches" aria-live="polite"></div></div>' +
    (first && !s.items.length
      ? "<small>" +
        t(
          "Use commas to add several items at once.",
          "Trenne mehrere Artikel mit Kommas.",
        ) +
        "</small>"
      : rows()) +
    (first && !s.items.length
      ? '<div class="staples"><b>' +
        t("Quick picks", "Schnellauswahl") +
        '</b><div class="wrap">' +
        groceries()
          .slice(0, 6)
          .map((x, i) =>
            btn(
              "quick",
              art(
                ["milk", "eggs", "bread", "banana", "tomatoes", "cheese"][i],
                32,
              ) + x,
              x,
            ),
          )
          .join("") +
        "</div></div>"
      : "") +
    (!first && s.remind
      ? "<small>" + od.when() + " · " + c.r2Pending + "</small>"
      : "")
  );
}
const groceries = () =>
  t(
    "Milk,Eggs,Bread,Bananas,Tomatoes,Cheese,Oat milk,Butter,Apples,Coffee,Pasta,Rice,Olive oil,Yogurt,Potatoes,Carrots,Chicken,Spinach,Flour,Salmon,Almond milk",
    "Milch,Eier,Brot,Bananen,Tomaten,Käse,Hafermilch,Butter,Äpfel,Kaffee,Nudeln,Reis,Olivenöl,Joghurt,Kartoffeln,Karotten,Hähnchen,Spinat,Mehl,Lachs,Mandelmilch",
  ).split(",");
function suggest() {
  const target = main.querySelector("#matches");
  if (!target) return;
  const last = s.raw.split(",").pop().trimStart();
  const qty = last.match(/^\d+\s*(?:[x×]|kg|g|ml|l)?\s+/i)?.[0] || "";
  const term = last.slice(qty.length).trim().toLowerCase();
  target.innerHTML = term
    ? groceries()
        .filter((x) => x.toLowerCase().includes(term))
        .slice(0, 3)
        .map((x) => btn("suggest", esc(qty + x), qty + x))
        .join("")
    : "";
}
const keys = ["Yearly", "Monthly", "Lifetime"];
const price = (i) =>
  t(
    "$" + (cents[i] / 100).toFixed(2),
    (cents[i] / 100).toFixed(2).replace(".", ",") + " €",
  );
function pay() {
  const p = s.plan,
    compact = o === 3 || o === 5;
  const names = t(keys, ["Jährlich", "Monatlich", "Lifetime"]);
  const choices = names
    .map((name, i) =>
      btn(
        "plan",
        compact
          ? name
          : "<span>" +
              name +
              (i === 0 && o === 1
                ? "<em>" + t("Best value", "Bestes Angebot") + "</em>"
                : "") +
              "</span><b>" +
              price(i) +
              "</b>",
        i,
        p === i,
      ),
    )
    .join("");
  const saving = Math.round(100 * (1 - cents[0] / (12 * cents[1])));
  const amount = compact
    ? '<div class="amount"><strong>' +
      price(p) +
      "</strong> " +
      [
        t("per year", "pro Jahr"),
        t("per month", "pro Monat"),
        t("once", "einmalig"),
      ][p] +
      (o === 3
        ? "<small>" +
          [
            t(
              "Save " + saving + "% vs monthly",
              saving + " % günstiger als monatlich",
            ),
            t("Flexible monthly billing", "Monatliche Abrechnung"),
            t("One payment, no renewal", "Einmal zahlen, kein Abo"),
          ][p] +
          "</small>"
        : "") +
      "</div>"
    : "";
  const benefits = [
    s.who
      ? t("Live shared lists with ", "Gemeinsame Listen in Echtzeit mit ") +
        group()
      : t("Unlimited lists", "Unbegrenzt viele Listen"),
    t(
      "Connect your own AI assistant, like ChatGPT or Claude",
      "Eigene KI wie ChatGPT oder Claude verbinden",
    ),
    t("Sync across devices", "Auf allen Geräten synchronisieren"),
  ];
  return (
    '<div class="benefits">' +
    benefits.map((x) => "<div>" + x + "</div>").join("") +
    "</div><small>" +
    t(
      "External AI is separate and optional.",
      "Externe KI ist separat und optional.",
    ) +
    '</small><div class="plans">' +
    choices +
    "</div>" +
    amount
  );
}
function consent() {
  return (
    art("sprig-full", 82) +
    title(
      t(
        "Help us improve Snacklist?",
        "Hilfst du uns, Snacklist zu verbessern?",
      ),
    ) +
    "<p>" +
    t(
      "With your permission, we'll save your setup answers (never your grocery items) so we can make onboarding better. You can turn this off anytime in Settings.",
      "Mit deiner Zustimmung speichern wir deine Antworten aus der Einrichtung (niemals deine Einkaufsliste), um den Start zu verbessern. Du kannst das jederzeit in den Einstellungen ändern.",
    ) +
    "</p><details><summary>" +
    t("Read Privacy Policy", "Datenschutzerklärung lesen") +
    "</summary><p>" +
    t(
      "We use who you shop with, your shopping day, reminder preference and discovery source to improve setup. We exclude groceries, invitation codes and exact times.",
      "Wir nutzen Einkaufsgruppe, Einkaufstag, Erinnerungswunsch und Entdeckungsquelle, um den Start zu verbessern. Artikel, Einladungscodes und genaue Uhrzeiten bleiben außen vor.",
    ) +
    "</p><p>" +
    c.r2Policy +
    "</p><p>" +
    c.r2Refusal +
    "</p></details>"
  );
}
function content() {
  switch (step) {
    case "entry":
    case "list":
      return listView();
    case "who":
      return (
        title(
          t("Who do you usually shop with?", "Mit wem kaufst du meistens ein?"),
        ) +
        '<div class="choices">' +
        audience()
          .map((x, i) => btn("who", x + "<span>›</span>", i, s.who === i))
          .join("") +
        "</div>" +
        (o === 5 && s.who
          ? btn(
              "toggle",
              promptText() + " " + (s.invited ? "✓" : "○"),
              "",
              s.invited,
            )
          : "")
      );
    case "invite":
      return s.invited ? title(promptText()) + invite() : invite();
    case "day":
      return od.screen() + (inline() && s.days.length ? od.reminder() : "");
    case "consent":
      return consent();
    case "pay":
      return pay();
    default:
      return od.screen();
  }
}
function footer() {
  if (step === "pay")
    return (
      "<small>" +
      [
        t(
          "Renews yearly until canceled in the store.",
          "Jährliche Verlängerung bis zur Kündigung im Store.",
        ),
        t(
          "Renews monthly until canceled in the store.",
          "Monatliche Verlängerung bis zur Kündigung im Store.",
        ),
        t("One-time purchase. No renewal.", "Einmalkauf. Keine Verlängerung."),
      ][s.plan] +
      "</small>" +
      primary(
        "buy",
        c["premiumBuy" + keys[s.plan]].replace("{price}", price(s.plan)),
      )
    );
  if (step === "consent")
    return (
      '<div class="pair">' +
      btn("consent", t("Accept", "Zustimmen"), 1) +
      btn("consent", t("Decline", "Ablehnen"), 0) +
      "</div>"
    );
  if (s.busy) return art("pickle", 44) + c.r2Setup + "<progress></progress>";
  if (step === "heard") return btn("heard", c.skipStores, "skip");
  if (step === "invite" && s.invited) return btn("next", c.onboardingNext);
  if (step === "invite")
    return btn("next", t("Maybe later", "Vielleicht später"));
  if (step === "entry" || (step === "who" && o === 5 && s.who))
    return primary("next", c.onboardingNext + " →");
  return "";
}
function phone(i) {
  if (!o) return od.phone(i);
  if (overlay)
    return (
      '<div class="surface"><div class="scroll">' + od.screen() + "</div></div>"
    );
  const paying = step === "pay",
    sheet = paying && o === 4,
    count = flow().indexOf(o === 5 ? "pay" : "labor"),
    question = i < count;
  const bar =
    '<div class="bar">' +
    (question && i
      ? btn("back", "‹ " + t("Back", "Zurück"))
      : art("pickle", 38)) +
    "<b>Snacklist</b>" +
    (question ? "<span>" + (i + 1) + " / " + count + "</span>" : "") +
    "</div>";
  const head = paying
    ? '<div class="payhead">' +
      art("pickle", 42) +
      '<b>Snacklist Premium</b><button data-act="close" aria-label="' +
      t("Close", "Schließen") +
      '">×</button></div>'
    : bar +
      (question
        ? '<div class="track"><div style="width:' +
          (100 * (i + 1)) / count +
          '%"></div></div>'
        : "");
  const foot = footer();
  return (
    (sheet
      ? '<div inert class="under">' + title(c.listMain) + rows() + "</div>"
      : "") +
    '<div class="surface ' +
    (sheet ? "sheet" : "") +
    '">' +
    head +
    '<div class="scroll" ' +
    (s.busy ? "inert" : "") +
    ">" +
    content() +
    "</div>" +
    (foot ? "<footer>" + foot + "</footer>" : "") +
    "</div>"
  );
}
