const names = () =>
  t(["Yearly", "Monthly", "Lifetime"], ["Jährlich", "Monatlich", "Lifetime"]);
const price = baseline.price;
function scene() {
  const i = s.frame;
  const lists = t(
    ["The Smiths", "BBQ", "Football club"],
    ["Familie Müller", "Grillen", "Fußballverein"],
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
  const base = !i && s.items.length ? s.items.slice(0, 1) : [items[0]];
  return `<div class="showcase">${lists.map((x, j) => btn("demo", x, j, j === i)).join("")}</div>
<div class="sample">
<div class="sceneTitle"><b>${lists[i]}</b><span class="faces"><i>${t("You", "Du")}</i><i>${people[0][0]}</i><i>${people[1][0]}</i></span></div>
${base.map((x) => '<div class="food">' + od.marketIcon(x) + esc(x) + "</div>").join("")}
${people.map((x, j) => `<div class="food incoming">${od.marketIcon(items[j + 1])}${items[j + 1]}<b>＋ ${x}</b></div>`).join("")}
</div>
`;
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
  return (
    title(t("A list for every plan", "Für jeden Plan eine Liste")) +
    `<div class="hero">${scene()}</div>
<p class="benefit">${t("Unlimited lists. Live sharing with as many people as you like.", "Unbegrenzt viele Listen. Live teilen mit beliebig vielen Personen.")}</p>
<div class="tiers">${names()
      .map((name, i) =>
        btn("plan", name + "<b>" + price(i) + "</b>", i, i === s.plan),
      )
      .join("")}</div>
${btn("restore", s.restored ? t("No purchases found", "Keine Käufe gefunden") : t("Restore Purchases", "Käufe wiederherstellen"))}`
  );
}
