import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Overview } from "./Overview";
import { Phone } from "./Phone";
import { Notes } from "./Notes";
import "./market.css";
import "./base.css";
import "./style.css";

import { DisplayRound } from "./DisplayRound";
import "./display.css";
import { Confirmation, RowComparison } from "./Confirmation";
function Round() {
  const [params, update] = useState(new URLSearchParams(location.search));
  const [run, restart] = useState({ key: 0 });
  const get = (key, values) =>
    values.includes(params.get(key)) ? params.get(key) : values[0];
  const lang = get("lang", ["en", "de"]),
    theme = get("theme", ["light", "dark"]),
    size = get("text", ["100", "200", "310"]),
    flow = get("flow", ["main", "six"]);
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
  const t = (en, de) => (lang === "en" ? en : de);
  const options = {
    today: [
      t("Today", "Heute"),
      t(
        "Create a shopping list without a discovery question.",
        "Eine Einkaufsliste ohne Zusatzfrage erstellen.",
      ),
    ],
    ha1: [
      t("Early step", "Früher Schritt"),
      t(
        "Ask just after consent, before the first item. Fixed order.",
        "Gleich nach der Zustimmung fragen. Feste Reihenfolge.",
      ),
    ],
    ha2: [
      t("After the first list", "Nach der ersten Liste"),
      t(
        "Ask when the draft is ready. Shuffle once per install and keep Other last.",
        "Nach dem Entwurf fragen. Einmal pro Installation mischen, Sonstiges zuletzt.",
      ),
    ],
    ha3: [
      t("Inline, no new step", "Direkt in der Liste"),
      t(
        "Select a chip or simply continue with the groceries.",
        "Eine Antwort antippen oder einfach weiter zur Einkaufsliste.",
      ),
    ],
    ha4: [
      t("Card on the list", "Karte auf der Liste"),
      t(
        "After Premium, answer or close the card with ×.",
        "Nach Premium antworten oder die Karte mit × schließen.",
      ),
    ],
    ha5: [
      t("Friend follow-up", "Optionale Nachfrage"),
      t(
        "Try Friend or family or Other to reveal a short text field.",
        "Freunde oder Familie oder Sonstiges öffnet ein kurzes Textfeld.",
      ),
    ],
  };
  const o = get("o", ["ha2", ...Object.keys(options)]);
  const change = (key, value) => {
    params.set(key, value);
    history.replaceState(null, "", "?" + params);
    update(new URLSearchParams(params));
    if (["o", "flow"].includes(key)) restart({ key: run.key + 1 });
  };
  const pills = (key, values, current) => (
    <div className="ak-pills">
      {Object.entries(values).map(([v, label]) => (
        <button
          key={v}
          aria-pressed={current === v}
          className={current === v ? "on" : ""}
          onClick={() => change(key, v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
  const initial =
    run.start || { today: "who", ha3: "who", ha4: "list" }[o] || "ask";
  return (
    <main>
      <header className="ak-hero">
        <p className="ak-kicker">
          <a href="/">← Snacklist · {t("All rounds", "Alle Runden")}</a>　 /　
          HA1–HA5　 ·　 Market
        </p>
        <h1>
          {t("How did you hear about us?", "Wie hast du von uns gehört?")}
        </h1>
        <p className="ak-q">
          {t(
            "Where can we ask without slowing down the first shop? Compare five placements with today’s guided start.",
            "Wann können wir fragen, ohne den ersten Einkauf zu bremsen? Fünf Varianten im Vergleich zum heutigen Einstieg.",
          )}
        </p>
      </header>
      <div className="ak-controls">
        {pills("lang", { en: "EN", de: "DE" }, lang)}
        {pills(
          "theme",
          { light: t("Light", "Hell"), dark: t("Dark", "Dunkel") },
          theme,
        )}
        {pills("text", { 100: "100%", 200: "200%", 310: "310%" }, size)}
        {pills(
          "flow",
          { main: "main", six: t("Six steps", "Sechs Schritte") },
          flow,
        )}
      </div>
      <div className="stage">
        <div>
          <div className="options">
            {Object.entries(options).map(([k, [name, desc]]) => (
              <button
                key={k}
                aria-pressed={k === o}
                onClick={() => change("o", k)}
              >
                <span className="ak-code">
                  {k === "today" ? name : k.toUpperCase()}
                </span>
                <strong>
                  {k === "today" ? t("Current flow", "Aktueller Ablauf") : name}
                </strong>
                <small>{desc}</small>
              </button>
            ))}
          </div>
          <h2>{options[o][0]}</h2>
          <p className="muted">{options[o][1]}</p>
          <div className="ak-pills">
            {[
              ["start", t("From start", "Ab Start")],
              ["who", t("First list", "Erste Liste")],
              [undefined, t("Reset", "Zurücksetzen")],
              ["join", t("Invited", "Eingeladen")],
            ].map(([start, label]) => (
              <button
                key={label}
                data-jump={start || "reset"}
                onClick={() => restart({ key: run.key + 1, start })}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="muted">
            {t(
              "Mock data only. Consent is set to Allow for shortcuts. Use From start to try declining.",
              "Nur Beispieldaten. Direkteinstiege setzen Zustimmung voraus. Ab Start kannst du ablehnen.",
            )}
          </p>
          {o === "ha5" && (
            <strong>
              {t(
                "Free text can contain names and needs Legal review.",
                "Freitext kann Namen enthalten und muss rechtlich geprüft werden.",
              )}
            </strong>
          )}
        </div>
        <Phone
          key={run.key + o}
          {...{ o, t, lang, initial }}
          invited={initial === "join"}
          full={flow === "six"}
          scale={Number(size) / 100}
        />
      </div>
      <Notes t={t} />
    </main>
  );
}
const path = location.pathname;
const oldOption = new URLSearchParams(location.search).get("o");
const shortcut =
  path === "/" &&
  (/^ha[1-5]$/i.test(oldOption)
    ? "/heard/ha/"
    : /^cp[1-5]$/i.test(oldOption)
      ? "/display/cp/"
      : null);
if (shortcut) location.replace(shortcut + location.search + location.hash);
else
  createRoot(document.getElementById("root")).render(
    path.startsWith("/display/confirm") ? (
      new URLSearchParams(location.search).has("sl2") ? (
        <RowComparison />
      ) : (
        <Confirmation />
      )
    ) : path.startsWith("/display/cp") ? (
      <DisplayRound />
    ) : path.startsWith("/heard/ha") ? (
      <Round />
    ) : (
      <Overview />
    ),
  );
