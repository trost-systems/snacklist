const names = () =>
  t(["Yearly", "Monthly", "Lifetime"], ["Jährlich", "Monatlich", "Lifetime"]);
const price = baseline.price;
function scene() {
  const i = s.frame;
  const tabs = t(
    ["Household", "Weekend", "Club"],
    ["Haushalt", "Wochenende", "Verein"],
  );
  const lists = t(
    ["Weekly groceries", "Saturday BBQ", "Club event"],
    ["Wocheneinkauf", "Grillabend", "Vereinsfest"],
  );
  const people = [
    ["Sam", "Jo"],
    ["Liv", "Ben"],
    ["Mia", "Kai"],
  ][i];
  const items = t(
    [
      ["Milk", "Tomatoes", "Cheese"],
      ["Bread", "Cheese", "Tomatoes"],
      ["Bananas", "Milk", "Eggs"],
    ],
    [
      ["Milch", "Tomaten", "Käse"],
      ["Brot", "Käse", "Tomaten"],
      ["Bananen", "Milch", "Eier"],
    ],
  )[i];
  const base =
    !i && s.items.length ? s.items.slice(0, o === 3 ? 3 : 1) : [items[0]];
  const preview = o === 3;
  return `${o === 2 ? '<div class="showcase">' + tabs.map((x, j) => btn("demo", x, j, j === i)).join("") + "</div>" : ""}
<div class="sample">
<div class="sceneTitle"><b>${lists[i]}</b><span class="faces"><i>${t("You", "Du")}</i><i>${people[0][0]}</i><i>${people[1][0]}</i></span></div>
${base.map((x) => '<div class="food">' + od.marketIcon(x) + esc(x) + "</div>").join("")}
${people.map((x, j) => `<div class="food incoming">${od.marketIcon(items[j + 1])}${items[j + 1]}<b>＋ ${x}</b></div>`).join("")}
</div>
${preview ? btn("demo", s.who ? t("Replay invitation", "Einladung abspielen") : t("Replay sync", "Sync abspielen") + " ↻", 0) : ""}
<div class="live"><span>● LIVE</span> ${s.who ? `<div class="status"><span>${t("Inviting ", "Einladung für ") + group()}</span><span>${t("Joined · ", "Dabei · ") + people.join(" + ")}</span></div>` : t("Shared list preview", "Vorschau einer geteilten Liste")}</div>`;
}
function animate() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  timer = setTimeout(() => {
    const hero = main.querySelector(".hero");
    if (hero.matches(":focus-within")) return animate();
    s.frame = (s.frame + 1) % 3;
    // Keep billing targets stationary while lists of different lengths rotate.
    hero.style.minHeight = hero.offsetHeight + "px";
    hero.innerHTML = scene();
    animate();
  }, 4500);
}
function pay() {
  const free = t("AI & API included free", "KI & API kostenlos dabei");
  const benefit = t(
    "Unlimited lists. Live sharing with as many people as you like.",
    "Unbegrenzt viele Listen. Live teilen mit beliebig vielen Personen.",
  );
  const intro = [
    null,
    t("Shop in sync", "Gemeinsam einkaufen"),
    t("A list for every plan", "Für jeden Plan eine Liste"),
    t("See your list come alive", "Deine Liste wird lebendig"),
    t("What you unlock", "Deine Vorteile"),
    t("Everyone on one page", "Alle auf einer Liste"),
  ][o];
  const comparison =
    '<div class="compare">' +
    [
      [t("AI & API", "KI & API"), t("Free", "Gratis")],
      [t("Unlimited lists", "Unbegrenzte Listen"), "Premium"],
      [
        t("Live sharing · many members", "Live teilen · viele Mitglieder"),
        "Premium",
      ],
    ]
      .map(([x, y]) => "<div>" + x + "<b>" + y + "</b></div>")
      .join("") +
    "</div>";
  const picker = names()
    .map((x, i) => {
      if (i === 2 && [1, 5].includes(o) && !s.expanded)
        return btn("expand", t("View Lifetime", "Lifetime anzeigen") + " ⌄");
      return btn(
        "plan",
        (o === 3 ? "<i>" + (s.plan === i ? "◉" : "○") + "</i>" : "") +
          x +
          "<b>" +
          price(i) +
          "</b>",
        i,
        s.plan === i,
      );
    })
    .join("");
  return (
    title(intro) +
    '<div class="hero">' +
    scene() +
    "</div>" +
    (o === 4
      ? comparison
      : '<p class="benefit">' +
        benefit +
        '</p><div class="free">✦ ' +
        free +
        "</div>") +
    '<div class="picker"><div class="deal"><b>' +
    t("Yearly · $2.08/mo", "Jährlich · 2,08 €/Monat") +
    "</b><span>" +
    t("Save 48%", "48 % sparen") +
    '</span></div><div class="tiers">' +
    picker +
    "</div>" +
    (s.expanded
      ? btn("expand", t("Hide Lifetime", "Lifetime ausblenden") + " ⌃")
      : "") +
    "</div>"
  );
}
function buy() {
  return (
    "<small>" +
    [
      t(
        "Renews yearly · Cancel anytime",
        "Verlängert sich jährlich · Jederzeit kündbar",
      ),
      t(
        "Renews monthly · Cancel anytime",
        "Verlängert sich monatlich · Jederzeit kündbar",
      ),
      t("Pay once · No renewal", "Einmal zahlen · Kein Abo"),
    ][s.plan] +
    "</small>" +
    primary(
      "buy",
      c["premiumBuy" + ["Yearly", "Monthly", "Lifetime"][s.plan]].replace(
        "{price}",
        price(s.plan),
      ),
    )
  );
}
