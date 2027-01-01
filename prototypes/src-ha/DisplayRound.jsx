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
    cp4: t("Fold a store for a tip", "Laden für Tipp einklappen"),
    cp5: t("List name → ⋯", "Listenname → ⋯"),
  };
  const samples = {
    none: t("Empty", "Leer"),
    one: t("One section", "Ein Abschnitt"),
    many: t("Many sections", "Viele Abschnitte"),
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
            "Choose a placement, then reopen to see how the store sections start. Tap the list name to switch shopping lists.",
            "Wähle eine Variante und öffne die App erneut. Über den Listennamen wechselst du die Einkaufsliste.",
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
                localStorage.removeItem("cp-stores-" + o);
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

export function Icon({ path }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export function Device({ o, t, c, scale, sample, renderSettings, navigation }) {
  const confirm = !!renderSettings;
  const key = "cp-stores-" + o;
  const [prefs, save] = useState(
    () =>
      JSON.parse(localStorage.getItem(key)) || {
        all: confirm,
        overrides: {},
        saved: confirm ? { 0: { 1: true }, 1: { 0: true } } : {},
        selected: 0,
      },
  );
  function update(patch) {
    const next = { ...prefs, ...patch };
    localStorage.setItem(key, JSON.stringify(next));
    save(next);
  }
  const lists = [t("Groceries", "Einkauf"), t("Office", "Büro")];
  const id = prefs.selected;
  const [index, select] = useState(id);
  const stores = [
    [
      sample === "long"
        ? t(
            "REWE at the central railway station",
            "REWE am Hauptbahnhof Südseite",
          )
        : "REWE",
      [
        ["milk", t("Whole milk", "Vollmilch"), "1 l"],
        ["bread", t("Rye bread", "Roggenbrot")],
        ["eggs", t("Eggs", "Eier"), "6"],
        ["oil", t("Olive oil", "Olivenöl")],
        ["paste", t("Tomato paste", "Tomatenmark")],
      ],
    ],
    [
      sample === "long"
        ? t("EDEKA by the old covered market", "EDEKA an der alten Markthalle")
        : "EDEKA",
      [
        ["banana", t("Bananas", "Bananen"), "4"],
        ["", t("Greek yogurt", "Griechischer Joghurt")],
        ["", t("Blueberries", "Heidelbeeren")],
        ["", t("Orange juice", "Orangensaft")],
        ["", t("Coffee", "Kaffee")],
      ],
    ],
    [t("Bakery", "Bäckerei"), [["bread", t("Rolls", "Brötchen"), "8"]]],
    [
      t("Drugstore", "Drogerie"),
      [
        ["", t("Shampoo", "Shampoo")],
        ["", t("Dish soap", "Spülmittel")],
      ],
    ],
    [
      c.noStore,
      [
        ["salt", t("Salt", "Salz")],
        ["", t("Matches", "Streichhölzer")],
      ],
    ],
  ];
  const office = [
    [
      "EDEKA",
      [
        ["milk", t("Oat milk", "Hafermilch")],
        ["", t("Coffee beans", "Kaffeebohnen")],
      ],
    ],
    [c.noStore, [["", t("Paper towels", "Küchenrolle")]]],
  ];
  if (confirm) {
    stores.push([
      "Recently used",
      [
        ["", "Butter"],
        ["", "Lemons"],
      ],
    ]);
    office.push(["Recently used", [["", "Tea"]]]);
  }
  const sections = [stores, office].map((rows) =>
    rows.slice(0, { none: 0, one: 1 }[sample] ?? rows.length),
  );
  const names = sections[id].map(([name]) => name);
  const items = sections[id].map(([, rows]) => rows);
  // Snapshot startup policy for both lists. A change only applies on next open.
  const [startup] = useState(() =>
    lists.map((_, i) => prefs.overrides[i] ?? prefs.all),
  );
  const [sessionFolds, setSessionFolds] = useState(() =>
    sections.map((rows, i) =>
      rows.map((_, j) => startup[i] || !!prefs.saved[i]?.[j]),
    ),
  );
  const fold = sessionFolds[id];
  function setFold(next, patch = {}) {
    setSessionFolds(sessionFolds.map((rows, i) => (i === id ? next : rows)));
    if (!startup[id])
      patch.saved = { ...prefs.saved, [id]: { ...prefs.saved[id], ...next } };
    update(patch);
  }
  const localNavigation = useState("list");
  const [screen, go] = navigation ?? localNavigation;
  const [tip, show] = useState(null);
  const settings = screen === "settings",
    more = screen === "more";
  const scroll = useRef(null);
  useEffect(() => {
    scroll.current.scrollTop = 0;
  }, [screen]);
  const display = t("Display", "Anzeige"),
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
        "Fold every store section in each shopping list on this device at launch.",
        "Beim App-Start alle Ladenabschnitte jeder Einkaufsliste auf diesem Gerät einklappen.",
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
    const offer = o === "cp4" && !fold[i] && !prefs.seen;
    if (offer) show(i);
    setFold(
      fold.map((v, j) => (j === i ? !v : v)),
      offer ? { seen: true } : {},
    );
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
  const current = !!prefs.overrides[index];
  const back = <Icon path="M20 12H4M12 4l-8 8 8 8" />;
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
        {!confirm && <StatusBar />}
        <div className="cp-bar">
          {more || settings ? (
            <>
              {settings && (
                <button
                  aria-label={t("Back", "Zurück")}
                  onClick={() => go("more")}
                >
                  {back}
                </button>
              )}
              {settings ? c.settingsTitle : c.tabMore}
            </>
          ) : (
            <>
              <button data-open="picker" onClick={() => go("picker")}>
                {lists[id]} <Icon path="M6 9l6 6 6-6" />
              </button>
              <button onClick={() => go("edit")}>
                {scale > 1 ? (
                  <span aria-label={c.listEdit} role="img">
                    <Icon path="M3 7h18M3 17h18M8 4v6M16 14v6" />
                  </span>
                ) : (
                  c.listEdit
                )}
              </button>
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
              {entry(
                "settings",
                confirm ? (
                  <span>
                    {c.settingsTitle}
                    <span className="confirm-detail">
                      {c.marketPersonalSettings}
                    </span>
                  </span>
                ) : (
                  c.settingsTitle
                ),
                () => go("settings"),
              )}
              {!confirm && <p>{c.marketPersonalSettings}</p>}
            </>
          ) : settings && confirm ? (
            renderSettings(prefs.all, update)
          ) : settings ? (
            <>
              {(o === "cp1" || o === "cp4") && (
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
                  <h4>{t("Your list is empty", "Deine Liste ist leer")}</h4>
                  <p>{c.addFieldHint}</p>
                </>
              )}
              {names.map((name, i) => (
                <section
                  key={id + "-" + i}
                  className={
                    confirm && name === "Recently used" ? "recent" : undefined
                  }
                >
                  <div className="cp-heading">
                    <button
                      data-fold={i}
                      aria-expanded={!fold[i]}
                      onClick={() => collapse(i)}
                    >
                      {name}
                      <i />
                      {(!confirm || name !== "Recently used") && (
                        <b>
                          {items[i].length}
                          {scale === 1 && (
                            <small>
                              {" "}
                              {t(
                                items[i].length === 1 ? "item" : "items",
                                "Artikel",
                              )}
                            </small>
                          )}
                        </b>
                      )}
                      <Icon path={fold[i] ? "M9 6l6 6-6 6" : "M6 9l6 6 6-6"} />
                    </button>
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
                    items[i].map(([art, title, qty]) =>
                      confirm && name === "Recently used" ? (
                        <div className="cp-row" key={title}>
                          {title}
                        </div>
                      ) : (
                        <label className="cp-row" key={title}>
                          <input type="checkbox" />
                          {art && scale === 1 && (
                            <img alt="" src={"/synced/" + art + ".png"} />
                          )}
                          <span>{title}</span>
                          {qty && <em>{qty}</em>}
                        </label>
                      ),
                    )}
                </section>
              ))}
            </>
          )}
        </div>
        {!more && !settings && (
          <div className="cp-add">
            {c.addFieldHint}
            {confirm ? (
              <Icon path="M10 5a2 2 0 0 1 4 0v6a2 2 0 0 1-4 0zM6 10a6 6 0 0 0 12 0M12 16v4" />
            ) : (
              <b>＋</b>
            )}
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
            aria-label={
              menu
                ? display
                : screen === "options"
                  ? lists[index]
                  : screen === "edit"
                    ? c.storesTitle
                    : c.listsTitle
            }
          >
            <div className="cp-actions">
              {screen === "options" && (
                <button
                  aria-label={t("Back", "Zurück")}
                  onClick={() => go("picker")}
                >
                  {back}
                </button>
              )}
              <button
                autoFocus
                className="cp-close"
                aria-label={close}
                onClick={dismiss}
              >
                <Icon path="M5 5l14 14M19 5L5 19" />
              </button>
            </div>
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
                <h4>{lists[index]}</h4>
                <div className="cp-entry">{c.listRenameTitle}</div>
                <div className="cp-entry">{c.switcherInvite}</div>
                {o === "cp5" && (
                  <>
                    {toggle(
                      "one",
                      t(
                        "Start with store sections collapsed",
                        "Ladenabschnitte beim Start eingeklappt",
                      ),
                      current,
                      () =>
                        update({
                          overrides: { ...prefs.overrides, [index]: !current },
                        }),
                    )}
                    <p>
                      {t(
                        "Only for “" +
                          lists[index] +
                          "” on this device, starting next launch.",
                        "Nur für „" +
                          lists[index] +
                          "“ auf diesem Gerät ab dem nächsten Start.",
                      )}
                    </p>
                  </>
                )}
              </>
            ) : screen === "edit" ? (
              <>
                <h4>{c.storesTitle}</h4>
                {names.map((name) => (
                  <div key={name} className="cp-entry">
                    {name}
                  </div>
                ))}
              </>
            ) : (
              <>
                <h4>{c.listsTitle}</h4>
                {lists.map((name, i) => (
                  <div className="cp-picker" key={i}>
                    {entry("list" + i, (id === i ? "✓ " : "") + name, () => {
                      update({ selected: i });
                      show(null);
                      dismiss();
                    })}
                    <button
                      data-open={"options" + i}
                      aria-label={c.flatListInfo.replace("{name}", name)}
                      onClick={() => options(i)}
                    >
                      ⋯
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
