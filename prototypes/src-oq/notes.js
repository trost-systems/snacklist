const titles = () =>
  t(
    [
      "OP2 baseline",
      "Horizontal · Checklist",
      "Rows · Next steps",
      "Horizontal · Two groups",
    ],
    [
      "OP2 Referenz",
      "Horizontal · Checkliste",
      "Zeilen · Nächste Schritte",
      "Horizontal · Zwei Gruppen",
    ],
  );
function notes() {
  const questions = t(
    [
      "Which picker? Start with three horizontal plans and Yearly selected.",
      "How should tools come up again? Offer setup after onboarding or Skip.",
      "Which list guidance? Start with a dismissible checklist.",
      "Show a savings badge? Keep it hidden until Legal clarifies.",
    ],
    [
      "Welche Tarifauswahl? Drei Tarife nebeneinander, jährlich vorausgewählt.",
      "Wie an Tools erinnern? Einrichtung nach dem Einstieg oder überspringen.",
      "Welche Hilfe auf der Liste? Eine ausblendbare Checkliste.",
      "Rabatt anzeigen? Ausblenden, bis die Rechtslage geklärt ist.",
    ],
  );
  return `<h3>OQ${o} · ${titles()[o]}</h3><p>${
    t(
      [
        "Original OP2, including its legacy offer and account flow.",
        "Three plans side by side. Set up after onboarding or Skip. Check off the first list actions.",
        "Three plan rows. One Continue after the tools explanation. A short Next steps card names the tools.",
        "Three plans side by side. Remind me after setup or Not now. Separate list tasks from later connections.",
      ],
      [
        "Unverändertes OP2 mit bisherigem Angebot und Kontofrage.",
        "Drei Tarife nebeneinander. Später einrichten oder überspringen. Erste Schritte abhaken.",
        "Drei Tarifzeilen. Einmal weiter nach der Erklärung. Kurze Übersicht mit gewählten Tools.",
        "Drei Tarife nebeneinander. Später erinnern oder jetzt nicht. Listenaufgaben und Tools getrennt.",
      ],
    )[o]
  }</p>
<h3>${t("Measured paths", "Gemessene Wege")} · 390 × 844</h3>
<table><thead><tr>${t(
    ["Round", "Free", "Paid", "CTA", "150%", "X"],
    ["Runde", "Gratis", "Abo", "CTA", "150%", "X"],
  )
    .map((x) => "<th>" + x + "</th>")
    .join(
      "",
    )}</tr></thead><tbody>${metrics.map((m, i) => `<tr class="${o === i ? "active" : ""}"><th>${i ? "OQ" + i : "OQ0"}</th><td>${m.free}</td><td>${m.paid}</td><td>${m.cta}</td><td>${m.scroll}</td><td>${m.x}</td></tr>`).join("")}</tbody></table>
<p>${t("Screens / taps for partners with three items. Paid includes signup and invitation. Includes automatic setup and List. Excludes optional selections, typing and scrolling. CTA checks the buy button before scrolling. 150% counts scrollable screens at worst. X is horizontal overflow in pixels.", "Seiten / Tipps für Paare mit drei Artikeln. Abo mit Anmeldung und Einladung. Inklusive Aufbau und Liste, ohne optionale Auswahl, Eingabe und Scrollen. CTA prüft die Kauftaste vor dem Scrollen. 150 % zählt maximal scrollbare Seiten. X zeigt horizontalen Überlauf in Pixeln.")}</p>
<h3>${t("Try OQ1 first", "Zuerst OQ1 testen")}</h3><p>${t("OQ1 keeps all three prices together and shows progress as you use the list. OQ3 comes second for separating shopping from optional connections.", "OQ1 zeigt alle Preise zusammen und macht Fortschritte auf der Liste sichtbar. OQ3 folgt mit klarer Trennung von Einkauf und optionalen Verbindungen.")}</p>
<h3>${t("Open questions", "Offene Fragen")}</h3>${questions.map((q, i) => "<p><b>OQ-Q" + (i + 1) + "</b> " + q + "</p>").join("")}`;
}
