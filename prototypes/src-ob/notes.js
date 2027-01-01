const metrics = [
  [5, 5, 7],
  [10, 10, 3],
  [10, 11, 3],
  [9, 9, 3],
  [10, 13, 3],
  [9, 8, 3],
  [7, 9, 3],
];
function notes() {
  const headings = t(
    [
      "Path",
      "Screens to list",
      "Taps to list",
      "Max decisions / screen",
      "Time to value¹",
      "Paywall after",
      "Overflow 150%",
    ],
    [
      "Weg",
      "Ansichten bis Liste",
      "Tipps bis Liste",
      "Max. Entscheidungen",
      "Zeit bis Liste¹",
      "Angebot nach",
      "Überlauf 150 %",
    ],
  );
  const after = t(
    [
      "Invite",
      "Staples recap",
      "Dinner recap",
      "Handoff recap",
      "Route recap",
      "Import recap",
      "Editable list",
    ],
    [
      "Einladung",
      "Vorratsübersicht",
      "Gericht",
      "Übergabe",
      "Route",
      "Import",
      "Bearbeitbare Liste",
    ],
  );
  const questions = t(
    [
      "What counts as success? Start with a second shop on the same list within seven days.",
      "Which dinner comes first? Start with tomato pasta and offer toast as an alternative.",
      "What if everything is at home? Keep the empty list editable.",
      "How many stores? Allow one to three and follow tap order.",
      "How long should setup take? Show actual changes and cap the demo at 1.8 seconds.",
      "Which answers can we keep? Ask once and discard preferences by default.",
      "When do we show prices? After a list preview, only on request.",
      "When should we ask for an account? Offer backup on the list and require sign-in for live sharing.",
    ],
    [
      "Was zählt als Erfolg? Ein zweiter Einkauf mit derselben Liste innerhalb von sieben Tagen.",
      "Welches Gericht zuerst? Tomatenpasta, alternativ Toast.",
      "Alles vorrätig? Die leere Liste bleibt bearbeitbar.",
      "Wie viele Läden? Ein bis drei, in der gewählten Reihenfolge.",
      "Wie lange dauert der Aufbau? Änderungen zeigen und die Demo auf 1,8 Sekunden begrenzen.",
      "Welche Antworten dürfen bleiben? Einmal fragen und standardmäßig verwerfen.",
      "Wann zeigen wir Preise? Nach der Vorschau und nur auf Wunsch.",
      "Wann brauchen wir ein Konto? Sicherung auf der Liste anbieten und Anmeldung zum Live-Teilen verlangen.",
    ],
  );
  return `<section class="panel"><h2>${t("Compare the paths", "Wege im Vergleich")}</h2><table><thead><tr>${headings.map((x) => "<th>" + x + "</th>").join("")}</tr></thead><tbody>${metrics.map(([screens, taps, max], i) => `<tr class="${i === 6 ? "best" : ""}">${[i === 6 ? "OB-W" : i ? "OB" + i : t("Today", "Heute"), screens, taps, max, (screens * 2 + taps * 1.5 + (i === 6 ? 0.9 : i === 2 ? 1.8 : i ? 1.2 : 0)).toFixed(1) + " s", after[i], 0].map((x, j) => `<td data-label="${headings[j]}">${x}</td>`).join("")}</tr>`).join("")}</tbody></table>
 <p class="muted">${t("¹ Scripted free path through prices to the List tab, including both endpoints. Estimate: 2 s per screen + 1.5 s per tap + setup. No typing or scrolling time. Today starts in the draft editor. Its seven decision groups are name, stores, starters, manual entry, privacy, continue and join. New paths peak at plan, purchase or free, and restore. Overflow counts screens with clipped content. Vertical scrolling is allowed.", "¹ Gemessener kostenloser Weg über die Preise zum Tab Liste, einschließlich Start und Ziel. Geschätzt mit 2 s je Ansicht, 1,5 s je Tipp plus Aufbau, ohne Tippen von Text oder Scrollen. Heute beginnt im Entwurf mit sieben Gruppen: Name, Läden, Vorschläge, Eingabe, Datenschutz, Weiter und Beitreten. Danach maximal drei Gruppen: Tarif, Kauf oder kostenlose Nutzung und Wiederherstellung. Überlauf zählt abgeschnittene Ansichten. Vertikales Scrollen ist möglich.")}</p></section>
 <section class="panel"><h2>${t("Recommendation", "Empfehlung")} · OB-W</h2><p>${t("Start with dinner or groceries. Edit the list before choosing whether to connect an assistant. The comparison uses tomato pasta, two items at home and one store.", "Mit einem Gericht oder Artikeln starten. Erst die Liste bearbeiten, dann über den Assistenten entscheiden. Der Vergleich nutzt Tomatenpasta, zwei Vorräte und einen Laden.")}</p>
 <h2>OB2</h2><p>${t("Removing two pantry staples turns dinner into a shorter list in front of you. That visible change gives the assistant offer a concrete purpose.", "Zwei Vorräte zu streichen verkürzt die Liste sichtbar. So wird klar, wobei der Assistent später helfen kann.")}</p>
 <h2>${t("Runner-up", "Zweite Wahl")} · OB1</h2><p>${t("One item works even when dinner is undecided. Use it as the speed control in testing.", "Ein Artikel reicht auch ohne Essensplan. Diese Variante dient im Test als Vergleich für die Geschwindigkeit.")}</p></section>
 <section class="panel"><h2>${t("Open questions & defaults", "Offene Fragen und Vorschläge")}</h2>${questions.map((x, i) => `<p><b>OB-Q${i + 1}</b> · ${x}</p>`).join("")}</section>`;
}
