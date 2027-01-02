const titles = () =>
  t(
    [
      "OD2 baseline",
      "Vertical plans",
      "Compact pair",
      "Billing switch",
      "List + sheet",
      "Six steps",
    ],
    [
      "OD2 Vergleich",
      "Tarifkarten",
      "Kompaktes Duo",
      "Tarifwechsel",
      "Liste + Angebot",
      "Sechs Schritte",
    ],
  );
function notes() {
  const questions = t(
    [
      "Where should invitations appear? On the ready list for shared shoppers.",
      "How should reminders open? Expand below the selected day.",
      "Which plan starts selected? Yearly, with full price visible.",
      "What happens to unsubmitted items? Add them on Continue.",
    ],
    [
      "Wo einladen? Auf der fertigen Liste bei gemeinsamen Einkäufen.",
      "Wann erinnern? Auswahl direkt unter dem Einkaufstag öffnen.",
      "Welcher Tarif ist vorausgewählt? Jährlich mit vollem Preis.",
      "Was passiert mit offenen Eingaben? Beim Weitergehen hinzufügen.",
    ],
  );
  return (
    "<h3>" +
    t("Compare paths", "Wege vergleichen") +
    "</h3><table><thead><tr><th>OR</th>" +
    t(
      ["Screens", "To input", "To list", "Rows", "Scroll"],
      ["Ansichten", "Bis Eingabe", "Bis Liste", "Zeilen", "Scroll"],
    )
      .map((x) => "<th>" + x + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    metrics
      .map(
        ([a, b], i) =>
          '<tr class="' +
          (o === i ? "active" : "") +
          '"><th>OR' +
          i +
          (i ? "" : " / OD2") +
          "</th>" +
          a
            .map((v, k) => "<td>" + v + (k === 1 ? "" : " / " + b[k]) + "</td>")
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table><p>" +
    t(
      "Solo / shared · 390 × 844. Screens include setup and ready list. Taps exclude typing and optional edits. Rows count fully visible items of 15 at 100%. Scroll counts screens needing vertical scrolling at 150% (worst language). No horizontal overflow.",
      "Allein / gemeinsam · 390 × 844. Inklusive Aufbau und Liste. Tipps ohne Texteingabe und Extras. Ganze Zeilen von 15 bei 100 %. Scrollbare Ansichten bei 150 % (höchster Wert). Kein horizontaler Überlauf.",
    ) +
    "</p><h3>" +
    t("Recommendation", "Empfehlung") +
    "</h3><p>" +
    t(
      "OR2 keeps invitations beside the real groceries and combines reminder choices, saving a screen over OR1 even for solo shoppers. Runner-up OR5 makes the shortest path, but adds a shared confirmation tap.",
      "OR2 zeigt Einladungen bei den Artikeln und spart selbst allein einen Schritt gegenüber OR1. OR5 ist kürzer, braucht aber bei gemeinsamen Einkäufen eine weitere Bestätigung.",
    ) +
    "</p><h3>" +
    t("Open questions", "Offene Fragen") +
    "</h3>" +
    questions
      .map((x, i) => "<p><b>OR-Q" + (i + 1) + "</b> " + x + "</p>")
      .join("")
  );
}
