import React, { useState, useEffect, useRef } from "react";
import { StatusBar } from "./Phone";
import copy from "./copy.json";
import findings from "./findings.json";

export function DisplayRound() {
  document.title = "Snacklist · CP · Display";
  const [params, set] = useState(new URLSearchParams(location.search));
  const [session, restart] = useState(0);
  const pick = (key, choices) =>
    choices.includes(params.get(key)) ? params.get(key) : choices[0];
  const lang = pick("lang", ["en", "de"]),
    theme = pick("theme", ["light", "dark"]),
    size = pick("text", ["100", "310"]);
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
  const t = (en, de) => (lang === "en" ? en : de);
  const options = {
    today: t("Manual only", "Nur manuell"),
    cp1: t("More → Settings", "Mehr → Einstellungen"),
    cp2: t("Page menu ⋯", "Seitenmenü ⋯"),
    cp3: t("Display in the header", "Anzeige im Kopfbereich"),
    cp4: t("Collapse a list for a tip", "Liste für Tipp einklappen"),
    cp5: t("List options ⋯", "Listenoptionen ⋯"),
  };
  const samples = {
    none: t("No lists", "Keine"),
    one: t("One list", "Eine"),
    many: t("Many", "Viele"),
    long: t("Long names", "Lange Namen"),
  };
  const sample = pick("sample", ["many", ...Object.keys(samples)]),
    o = pick("o", ["cp1", ...Object.keys(options)]);
  const change = (key, value) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    history.replaceState(null, "", "?" + next);
    set(next);
  };
  const pills = (key, choices, current) => (
    <div className="ak-pills">
      {Object.entries(choices).map(([v, label]) => (
        <button
          key={v}
          data-choice={key + "-" + v}
          aria-pressed={current === v}
          className={current === v ? "on" : ""}
          onClick={() => change(key, v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
  return (
    <main className="cp-round">
      <header className="ak-hero">
        <p className="ak-kicker">
          <a href="/">← Snacklist · {t("All rounds", "Alle Runden")}</a>　 /　
          CP1–CP5　 ·　 Market
        </p>
        <h1>
          {t(
            "Where should display customizations like 'start lists collapsed' live?",
            "Wohin gehören Anzeigeoptionen wie „Listen beim Start eingeklappt“?",
          )}
        </h1>
        <p className="ak-q">
          {t(
            "Today adapts the current single-list screen to show all lists together. Try a placement, then reopen to test the next cold start.",
            "Heute zeigt die aktuelle Listenansicht mit allen Listen zusammen. Wähle eine Variante und öffne die App erneut.",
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
        {pills("text", { 100: "100%", 310: "310%" }, size)}
        {pills("sample", samples, sample)}
      </div>
      <div className="stage">
        <div className="cp-guide">
          <div className="options">
            {Object.entries(options).map(([key, title]) => (
              <button
                key={key}
                aria-pressed={key === o}
                onClick={() => change("o", key)}
              >
                <span className="ak-code">
                  {key === "today" ? t("Today", "Heute") : key.toUpperCase()}
                </span>
                <strong>{title}</strong>
              </button>
            ))}
          </div>
          <section className="panel cp-data">
            <h2>390 × 844</h2>
            <div className="table">
              <table>
                <thead>
                  <tr>
                    {findings.columns.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {findings.rows.map((row) => (
                    <tr
                      key={row[0]}
                      className={row[0].toLowerCase() === o ? "best" : ""}
                    >
                      {row.map((v, i) => (
                        <td key={i}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted">{findings.method}</p>
          </section>
        </div>
        <div className="cp-demo">
          <div className="ak-pills">
            <button
              className="on"
              data-reopen
              onClick={() => restart(session + 1)}
            >
              ↻ {t("Reopen app", "Neu öffnen")}
            </button>
            <button
              data-reset
              onClick={() => {
                localStorage.removeItem("display-" + o);
                restart(session + 1);
              }}
            >
              {t("Reset option", "Zurücksetzen")}
            </button>
            <span className="muted" role="status">
              {options[o]} · {t("Open", "Start")} {session + 1}
            </span>
          </div>
          <Device
            key={[o, sample, session].join()}
            {...{ o, t, sample }}
            c={copy[lang]}
            scale={Number(size) / 100}
          />
        </div>
      </div>
      <section className="panel">
        <h2>Recommendation</h2>
        <p>{findings.recommendation}</p>
        <h2>Open questions</h2>
        {findings.questions.map((q) => (
          <p key={q}>{q}</p>
        ))}
      </section>
    </main>
  );
}

function Device({ o, t, c, scale, sample }) {
  const names = [
    t("Groceries", "Einkauf"),
    t("Saturday brunch", "Samstagsbrunch"),
    t("Drugstore", "Drogerie"),
    t("Office kitchen", "Büroküche"),
    t("Camping", "Camping"),
    t("Farmers’ market", "Wochenmarkt"),
    t("Bakery", "Bäckerei"),
  ];
  if (sample === "long")
    names.splice(
      0,
      2,
      t(
        "Groceries for the whole family at the lake house",
        "Wocheneinkauf für die ganze Familie am Ferienhaus",
      ),
      t(
        "Saturday brunch with friends from the neighborhood",
        "Samstagsfrühstück mit Freunden aus der Nachbarschaft",
      ),
    );
  names.length = { none: 0, one: 1 }[sample] ?? names.length;
  const items = [
    [
      ["milk", t("Whole milk", "Vollmilch"), "1 l"],
      ["bread", t("Rye bread", "Roggenbrot")],
      ["eggs", t("Eggs", "Eier"), "6"],
      ["oil", t("Olive oil", "Olivenöl")],
      ["paste", t("Tomato paste", "Tomatenmark")],
    ],
    [
      ["banana", t("Bananas", "Bananen"), "4"],
      ["", t("Greek yogurt", "Griechischer Joghurt")],
      ["", t("Blueberries", "Heidelbeeren")],
      ["", t("Orange juice", "Orangensaft")],
      ["", t("Coffee", "Kaffee")],
    ],
    [
      ["", t("Shampoo", "Shampoo")],
      ["", t("Dish soap", "Spülmittel")],
    ],
    [["milk", t("Oat milk", "Hafermilch")]],
    [
      ["salt", t("Salt", "Salz")],
      ["", t("Matches", "Streichhölzer")],
    ],
    [["", t("Carrots", "Karotten")]],
    [["bread", t("Rolls", "Brötchen"), "8"]],
  ];
  const key = "display-" + o;
  const [prefs, save] = useState(
    () =>
      JSON.parse(localStorage.getItem(key)) || { all: false, overrides: {} },
  );
  function update(patch) {
    const next = { ...prefs, ...patch };
    localStorage.setItem(key, JSON.stringify(next));
    save(next);
  }
  const [fold, setFold] = useState(() =>
    names.map((_, i) => prefs.overrides[i] ?? prefs.all),
  );
  const [screen, go] = useState("list"),
    [tip, show] = useState(null),
    [index, select] = useState(0);
  const settings = screen === "settings",
    more = screen === "more";
  const scroll = useRef(null);
  useEffect(() => {
    scroll.current.scrollTop = 0;
  }, [screen]);
  const display = t("Display", "Anzeige"),
    all = t("All lists", "Alle Listen"),
    close = t("Close", "Schließen");
  const toggle = (id, label, on, act) => (
    <button
      className="cp-toggle"
      data-switch={id}
      role="switch"
      aria-checked={on}
      onClick={act}
    >
      {label}
      <i />
    </button>
  );
  const globalControl = toggle(
    "all",
    t("Start with lists collapsed", "Listen beim Start eingeklappt"),
    prefs.all,
    () => update({ all: !prefs.all }),
  );
  const hint = (
    <p>
      {t(
        "All lists on this device. Takes effect next time you open the app.",
        "Alle Listen auf diesem Gerät. Gilt ab dem nächsten App-Start.",
      )}
    </p>
  );
  const control = (
    <>
      {globalControl}
      {hint}
    </>
  );
  const entry = (id, label, act) => (
    <button data-open={id} className="cp-entry" onClick={act}>
      {label}
      <span aria-hidden="true">›</span>
    </button>
  );
  function collapse(i) {
    setFold(fold.map((v, j) => (j === i ? !v : v)));
    if (o === "cp4" && !fold[i] && !prefs.seen) {
      show(i);
      update({ seen: true });
    }
  }
  const options = (i) => {
    select(i);
    go("options");
  };
  const dismiss = () => go("list");
  const menu = screen === "menu",
    inline = screen === "inline";
  const overlay =
    menu || screen === "options" || screen === "edit" || screen === "picker";
  const current = prefs.overrides[index];
  const switchOverride = (value) =>
    update({ overrides: { ...prefs.overrides, [index]: value } });
  const dots = t("List options", "Listenoptionen");
  return (
    <div
      className="ak-phone cp"
      style={{ "--ts": scale }}
      data-large={scale > 1}
      onKeyDown={(e) => {
        if (e.key === "Escape") go(settings ? "more" : "list");
      }}
    >
      <div className="ak-phone-inner" inert={overlay}>
        <StatusBar />
        <div className="cp-bar">
          {more || settings ? (
            <>
              {settings && (
                <button
                  aria-label={t("Back", "Zurück")}
                  onClick={() => go("more")}
                >
                  ←
                </button>
              )}
              {settings ? c.settingsTitle : c.tabMore}
            </>
          ) : (
            <>
              <button onClick={() => go("picker")}>{all} ⌄</button>
              <button onClick={() => go("edit")}>{c.listEdit}</button>
              {o === "cp2" && (
                <button
                  data-open="menu"
                  aria-label={t("Page menu", "Seitenmenü")}
                  onClick={() => go("menu")}
                >
                  ⋯
                </button>
              )}
            </>
          )}
        </div>
        {o === "cp3" && !more && !settings && (
          <button
            className="cp-display"
            data-open="inline"
            aria-expanded={inline}
            onClick={() => go(inline ? "list" : "inline")}
          >
            ☷　{display} {inline ? "⌃" : "⌄"}
          </button>
        )}
        <div className="scroll" ref={scroll}>
          {more ? (
            <>
              {[c.account, "Snacklist Premium"].map((v) => (
                <div className="cp-entry" key={v}>
                  {v}
                </div>
              ))}
              {entry("settings", c.settingsTitle, () => go("settings"))}
              <p>{c.marketPersonalSettings}</p>
            </>
          ) : settings ? (
            <>
              {(o === "cp1" ||
                o === "cp4" ||
                (!names.length && o === "cp5")) && (
                <>
                  <h4>{display}</h4>
                  {control}
                </>
              )}
              <div className="cp-entry">{c.language}</div>
              <div className="cp-entry">{c.settingsPush}</div>
            </>
          ) : (
            <>
              {inline && <div className="cp-tip">{control}</div>}
              {!names.length && (
                <>
                  <h4>{t("No lists yet", "Noch keine Listen")}</h4>
                  <p>
                    {t(
                      "Create a shopping list to get started.",
                      "Erstelle deine erste Einkaufsliste.",
                    )}
                  </p>
                </>
              )}
              {names.map((name, i) => (
                <section key={i}>
                  <div className="cp-heading">
                    <button
                      data-fold={i}
                      aria-expanded={!fold[i]}
                      onClick={() => collapse(i)}
                    >
                      {name}
                      <i />
                      <b>{items[i].length}</b>
                      <span aria-hidden="true">{fold[i] ? "⌄" : "⌃"}</span>
                    </button>
                    {o === "cp5" && (
                      <button
                        data-open={"options" + i}
                        aria-label={dots + " · " + name}
                        onClick={() => options(i)}
                      >
                        ⋯
                      </button>
                    )}
                  </div>
                  {tip === i && (
                    <div className="cp-tip">
                      {control}
                      <button className="cp-done" onClick={() => show(null)}>
                        {c.done}
                      </button>
                    </div>
                  )}
                  {!fold[i] &&
                    items[i].map(([art, title, qty]) => (
                      <label className="cp-row" key={title}>
                        <input type="checkbox" />
                        {art && scale === 1 && (
                          <img alt="" src={"/synced/" + art + ".png"} />
                        )}
                        <span>{title}</span>
                        {qty && <em>{qty}</em>}
                      </label>
                    ))}
                </section>
              ))}
            </>
          )}
        </div>
        {!more && !settings && (
          <div className="cp-add">
            {c.addFieldHint}
            <b>＋</b>
          </div>
        )}
        <nav>
          <button aria-pressed={!more && !settings} onClick={dismiss}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M1 3h3l4 13h11l3-10H5M9 20h1m8 0h1" />
            </svg>
            {c.tabList}
          </button>
          <button
            data-open="more"
            aria-pressed={more || settings}
            onClick={() => go("more")}
          >
            ☰　{c.tabMore}
          </button>
        </nav>
      </div>
      {overlay && (
        <div
          className={"cp-overlay " + (menu ? "cp-menu" : "")}
          onClick={(e) => {
            if (e.target === e.currentTarget) dismiss();
          }}
        >
          <div
            className="scroll"
            role="dialog"
            aria-modal="true"
            aria-label={menu ? display : dots}
          >
            <button
              autoFocus
              className="cp-close"
              aria-label={close}
              onClick={dismiss}
            >
              ×
            </button>
            {menu ? (
              <>
                <h4>{display}</h4>
                {control}
                <button
                  className="cp-done"
                  onClick={() => {
                    setFold(names.map(() => !fold.every(Boolean)));
                    dismiss();
                  }}
                >
                  {fold.every(Boolean)
                    ? t("Expand all", "Alle ausklappen")
                    : t("Collapse all", "Alle einklappen")}
                </button>
              </>
            ) : screen === "options" ? (
              <>
                <h4>{names[index]}</h4>
                {toggle(
                  "one",
                  t(
                    "Start this list collapsed",
                    "Diese Liste eingeklappt starten",
                  ),
                  current ?? prefs.all,
                  () => switchOverride(!(current ?? prefs.all)),
                )}
                {current === undefined ? (
                  <p>
                    {t(
                      "Follows the device default",
                      "Folgt dem Gerätestandard",
                    )}
                  </p>
                ) : (
                  <button
                    className="cp-done"
                    onClick={() => switchOverride(undefined)}
                  >
                    {t("Use device default", "Gerätestandard verwenden")}
                  </button>
                )}
                <h4>{t("Device default", "Gerätestandard")}</h4>
                {globalControl}
                <p>
                  {t(
                    "Applies on next open except where a list has its own setting.",
                    "Gilt beim nächsten Start außer für Listen mit eigener Einstellung.",
                  )}
                </p>
              </>
            ) : (
              <>
                <h4>{screen === "edit" ? c.listEdit : all}</h4>
                {names.map((name, i) => (
                  <React.Fragment key={i}>
                    {entry("jump" + i, name, () => {
                      if (screen === "edit" && o === "cp5") options(i);
                      else {
                        dismiss();
                        requestAnimationFrame(() =>
                          scroll.current
                            .querySelectorAll("section")
                            [i].scrollIntoView({ block: "start" }),
                        );
                      }
                    })}
                  </React.Fragment>
                ))}
                {!names.length && t("No lists yet", "Noch keine Listen")}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
