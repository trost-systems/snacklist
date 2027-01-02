const titles = () =>
  t(
    [
      "OR2 baseline",
      "Live sync",
      "List showcase",
      "Live invite",
      "Value comparison",
      "Market spotlight",
    ],
    [
      "OR2 Referenz",
      "Live-Sync",
      "Listenwechsel",
      "Live-Einladung",
      "Leistungsvergleich",
      "Market-Bühne",
    ],
  );
function notes() {
  const questions = t(
    [
      "Which offer should lead? Start with OP1 and Yearly.",
      "How visible should Lifetime be? Keep it one tap away.",
      "Which list should open the demo? Use the shopper’s own items first.",
      "When should free shoppers see an invite? In the shared list after welcome.",
    ],
    [
      "Welches Angebot zuerst? OP1 mit Jahresabo.",
      "Wie sichtbar soll Lifetime sein? Einen Tipp entfernt.",
      "Welche Liste zuerst zeigen? Die eigenen Artikel.",
      "Wann kostenlos einladen? In der geteilten Liste nach der Begrüßung.",
    ],
  );
  return `<h3>${t("Measured paths", "Gemessene Wege")} · 390 × 844</h3>
<table><thead><tr>${t(
    ["OP", "Screens", "Input", "Taps", "CTA", "150%", "X"],
    ["OP", "Seiten", "Start", "Tipps", "CTA", "150%", "X"],
  )
    .map((x) => "<th>" + x + "</th>")
    .join(
      "",
    )}</tr></thead><tbody>${metrics.map(({ screens, input, taps, cta, scroll, x }, i) => `<tr class="${o === i ? "active" : ""}"><th>${i ? "OP" + i : "OR2"}</th><td>${screens}</td><td>${input}</td><td>${taps}</td><td>${cta}</td><td>${scroll}</td><td>${x}</td></tr>`).join("")}</tbody></table>
<p>${t("Free solo / free shared / paid shared. Screens include setup and destination. Taps exclude typing, edits and optional stores. Input counts steps before entry. CTA visible without scrolling. Worst scroll count at 150% and horizontal overflow in px. OR2 stops at the ready list.", "Gratis allein / geteilt / Abo geteilt. Inklusive Aufbau und Ziel. Ohne Eingabe, Änderungen und optionale Läden. Start bis Eingabe. CTA ohne Scrollen. Maximal scrollbare Seiten bei 150 % und horizontaler Überlauf in px. OR2 endet bei der fertigen Liste.")}</p>
<h3>${t("Try OP1 first", "Zuerst OP1 testen")}</h3><p>${t("With the same path length and visible buy button, OP1 shows live sync and two clear prices on day one. OP2 is the runner-up for comparing lists and all three plans without an extra tap.", "Bei gleicher Weglänge und sichtbarer Kauftaste zeigt OP1 direkt Live-Sync und zwei klare Preise. OP2 folgt mit Listenwechsel und drei Tarifen ohne zusätzlichen Tipp.")}</p>
<p>FOCUS · Earn trust · RevenueCat SOSA 2026 / Paywalls V2</p>
<h3>${t("Open questions", "Offene Fragen")}</h3>${questions.map((q, i) => "<p><b>OP-Q" + (i + 1) + "</b> " + q + "</p>").join("")}`;
}
