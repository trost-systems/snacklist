const titles = () =>
  t(
    [
      "Today (OB-R2)",
      "Straight-through Q&A",
      "Value on screen 1",
      "Inline day + reminder",
      "Habit & household",
      "Multi-day + quick-add",
    ],
    [
      "Heute (OB-R2)",
      "Direkte Fragen",
      "Liste zuerst",
      "Tag und Zeit zusammen",
      "Gewohnheit & Haushalt",
      "Mehrere Tage & Schnellwahl",
    ],
  );
function notes() {
  return `<h3>${t("Guest path", "Gastablauf")} · 390 × 844</h3>
 <table><thead><tr>${t(
   ["Round", "Screens", "To input", "To list", "Rows", "150% ↕"],
   ["Runde", "Seiten", "Eingabe", "Liste", "Zeilen", "150% ↕"],
 )
   .map((x) => "<th>" + x + "</th>")
   .join("")}</tr></thead>
 <tbody>${metrics.map((r, i) => `<tr class="${i === o ? "active" : ""}"><th>${i ? "OD" + i : "OD0 · OB-R2"}</th>${r.map((x) => "<td>" + x + "</td>").join("")}</tr>`).join("")}</tbody></table>
 <p>${t("Taps to input and guest list exclude typing. Saturday, default reminder, Instagram, solo, close, decline. Rows count fully visible groceries at 100%. ↕ counts screens needing vertical scroll at 150%. Worst of EN and DE.", "Tipps bis Eingabe und Gastliste ohne Tippen von Text. Samstag, Standardzeit, Instagram, allein, schließen, ablehnen. Ganze Artikelzeilen bei 100 %. ↕ zählt Seiten mit Scrollbedarf bei 150 %. Ungünstigster Wert aus EN und DE.")}</p>
 <h3>${t("Start with OD2", "Favorit OD2")}</h3>
 <p>${t("OD2 reduces mental load with immediate list input and six taps to the guest list versus eight today. It shows the reminder alongside prices. OD3 is next for a shorter flow, but asks about discovery before shopping.", "OD2 startet direkt mit Artikeln und braucht sechs statt acht Tipps bis zur Gastliste. Die Erinnerung steht bei den Preisen. OD3 ist kürzer, fragt aber zuerst nach der Quelle.")}</p>
 <h3>${t("Decisions · proposed defaults", "Fragen · Vorschläge")}</h3>
 ${t(
   [
     "Which question first? Start with groceries.",
     "What if days vary? Offer a selectable reference day or no reminder.",
     "Where should HA2 go? Last question, skippable.",
     "How should prices appear? Full page with list preview and pinned Close.",
   ],
   [
     "Welche Frage zuerst? Mit Artikeln starten.",
     "Wechselnde Tage? Bezugstag wählen oder keine Erinnerung.",
     "Wann HA2? Als letzte Frage, überspringbar.",
     "Preise? Ganze Seite mit Listenvorschau und festem Schließen.",
   ],
 )
   .map((x, i) => `<p><b>OD-Q${i + 1}</b> ${x}</p>`)
   .join("")}`;
}
