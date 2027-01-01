import React from "react";
const data = [
  ["Today", 0, 0, 7, 30.5, "—"],
  ["HA1", 1, 1, 8, 37, "8 / 8"],
  ["HA2", 0, 1, 8, 37, "8 / 8"],
  ["HA3", 0, 0, 7, 30.5, "4 / 4"],
  ["HA4", 0, 0, 7, 30.5, "8 / 8"],
  ["HA5", 0, 1, 8, 37, "8 / 8"],
];
export function Notes({ t }) {
  const questions = [
    t(
      "When? After the first draft, before account creation (HA2).",
      "Wann? Nach dem ersten Entwurf, vor dem Konto (HA2).",
    ),
    t(
      "Required? No. Offer Skip and never ask again during setup.",
      "Pflicht? Nein. Überspringen anbieten und beim Einrichten nicht erneut fragen.",
    ),
    t(
      "Which sources? Keep the eight choices shown, including separate X and LinkedIn answers.",
      "Welche Quellen? Die acht gezeigten Antworten, X und LinkedIn getrennt.",
    ),
    t(
      "Shuffle? Once per install, with Other always last.",
      "Mischen? Einmal pro Installation, Sonstiges immer zuletzt.",
    ),
    t(
      "Free text? No. HA5 can capture names and needs Legal review.",
      "Freitext? Nein. HA5 kann Namen erfassen und muss rechtlich geprüft werden.",
    ),
    t(
      "Analytics declined or unknown? Hide the question and send nothing.",
      "Nutzungsdaten abgelehnt oder offen? Frage ausblenden und nichts senden.",
    ),
    t(
      "Invited joiners? Exclude them. HA1 and HA3 can appear before someone chooses a code, so discard that answer on join.",
      "Eingeladene? Ausnehmen. HA1 und HA3 können vor der Codewahl erscheinen. Beim Beitritt die Antwort verwerfen.",
    ),
    t(
      "Storage? One consented PostHog event, no new profile fields or Supabase records.",
      "Speichern? Ein PostHog-Ereignis mit Zustimmung, keine neuen Profilfelder oder Supabase-Einträge.",
    ),
  ];
  return (
    <>
      <section className="panel">
        <h2>
          {t("What the extra step buys", "Was der zusätzliche Schritt bringt")}
        </h2>
        <p>
          <strong>{t("Pick HA2.", "Empfehlung HA2.")} </strong>
          {t(
            "All eight answers fit after people have tried the list. One extra tap buys a full set of visible choices without delaying the first item.",
            "Nach dem Ausprobieren der Liste sind alle acht Antworten sichtbar. Ein zusätzlicher Tipp zeigt die ganze Auswahl, ohne den ersten Artikel zu verzögern.",
          )}
        </p>
        <p>
          <strong>{t("Runner-up HA3.", "Zweite Wahl HA3.")} </strong>
          {t(
            "Ignoring the chips adds no taps. Only four answers fit above the fold with four groceries, which may favour the first sources.",
            "Wer die Chips ignoriert, tippt nicht öfter. Bei vier Artikeln sind nur vier Antworten sofort sichtbar. Das könnte die ersten Quellen begünstigen.",
          )}
        </p>
      </section>
      <section className="panel">
        <h2>{t("Path to the list", "Weg zur Liste")} · 390 × 844</h2>
        <div className="table">
          <table>
            <thead>
              <tr>
                {[
                  t("Round", "Runde"),
                  t("Δ editor", "Δ Entwurf"),
                  t("Δ saved", "Δ gespeichert"),
                  t("Taps", "Tipps"),
                  t("Est.", "Ca."),
                  t("Visible", "Sichtbar") + " 100% EN / DE",
                  t("Clipped", "Beschnitten") + " 310% EN / DE",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map(([id, e, s, n, sec, visible]) => (
                <tr
                  id={id.toLowerCase()}
                  key={id}
                  className={id === "HA2" ? "best" : ""}
                >
                  {[id, "+" + e, "+" + s, n, sec + " s", visible, "0 / 0"].map(
                    (x, i) => (
                      <td key={i}>{x}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">
          {t(
            "Δ counts extra taps versus Today to open the editor and to reach the saved list. On main, tap Get started, allow analytics, add milk, continue, simulate sign-up and defer invite and Premium. Choose X on a dedicated step. Leave inline chips untouched. HA3 adds one tap if answered. HA5 adds another for a follow-up.",
            "Δ zählt zusätzliche Tipps gegenüber heute bis zum Entwurf und zur gespeicherten Liste. Auf main starten, zustimmen, Milch hinzufügen, weiter, Anmeldung simulieren, Einladung und Premium vertagen. Auf eigenen Schritten X wählen. Chips ignorieren. Eine Antwort bei HA3 und die Nachfrage bei HA5 kosten jeweils einen weiteren Tipp.",
          )}
        </p>
        <p className="muted">
          {t(
            "Estimated time to saved list assumes 1.5 s per tap, 20 s skimming shared screens and 5 s reading a dedicated question. Excludes scrolling, typing, authentication and network waits. Visibility uses the four-item preview. Both themes agree. Large text scrolls vertically. Clipping counts exclude normal scrolling.",
            "Schätzung bis zur gespeicherten Liste mit 1,5 s pro Tipp, 20 s zum Überfliegen und 5 s für eine eigene Frage. Ohne Scrollen, Tippen von Text, Anmeldung und Wartezeiten. Sichtbarkeit bei vier Artikeln. Beide Farbschemata stimmen überein. Große Schrift scrollt vertikal. Normales Scrollen zählt nicht als Beschnitt.",
          )}
        </p>
        <p className="muted">
          {t(
            "Main goes from the first list straight to account creation. Tap the list name for name and stores. Six steps restores the requested name → stores → groceries path. Both use the requested numbered progress bar.",
            "Auf main folgt nach der ersten Liste direkt das Konto. Der Listenname öffnet Name und Läden. Sechs Schritte zeigt den gewünschten Weg über Name, Läden und Artikel. Beide nutzen die gewünschte nummerierte Fortschrittsanzeige.",
          )}
        </p>
      </section>
      <section className="panel">
        <h2>
          {t("Open questions and defaults", "Offene Fragen und Vorschläge")}
        </h2>
        {questions.map((q, i) => (
          <p key={q}>
            <strong>HA-Q{i + 1}</strong>　{q}
          </p>
        ))}
      </section>
      <section className="panel">
        <h2>{t("What we can learn", "Was wir erfahren")}</h2>
        <p>
          {t(
            "For the 4–17 January 2027 founder test, compare reported X and LinkedIn discovery with campaign totals. iOS cannot tie a tagged store link to an individual install here. A source cannot tell us which post worked.",
            "Für den Test vom 4. bis 17. Januar 2027 vergleichen wir X und LinkedIn mit den Kampagnensummen. Unter iOS fehlt die Zuordnung eines Store-Links zur einzelnen Installation. Die Quelle verrät keinen konkreten Beitrag.",
          )}
        </p>
        <p>
          {t(
            "Proposed only. With current analytics consent, send",
            "Vorschlag. Nur mit aktueller Zustimmung senden wir",
          )}{" "}
          <code>heard_about_answered</code>{" "}
          {t(
            "once with a fixed source or skipped.",
            "einmal mit einer festen Quelle oder skipped.",
          )}{" "}
          <code>
            x, linkedin, friend_family, store_search, google_search, ai, forum,
            other, skipped
          </code>
          .{" "}
          {t(
            "No PII, free text, list contents or Supabase writes. Keep person properties limited to",
            "Keine persönlichen Angaben, Freitexte, Listeninhalte oder Supabase-Einträge. Profilfelder bleiben",
          )}{" "}
          <code>is_internal</code> + <code>play_test</code>.
        </p>
        <p>
          {t(
            "The RevenueCat webhook already sends consented events to PostHog under the account ID used at identify.",
            "Der RevenueCat-Webhook sendet bei Zustimmung bereits Ereignisse mit derselben Konto-ID wie identify an PostHog.",
          )}{" "}
          <code>
            trial_started, initial_purchase, purchase_renewed,
            purchase_cancelled, purchase_expired
          </code>
          .{" "}
          {t(
            "Group linked answers by paid conversion and expiry. Check pre-sign-in identity linking first. Cancellation alone does not mean access ended.",
            "Verknüpfte Antworten nach Kauf und Ablauf gruppieren. Zuerst die Verknüpfung vor der Anmeldung prüfen. Kündigung allein bedeutet noch kein Ende des Zugangs.",
          )}
        </p>
      </section>
    </>
  );
}
