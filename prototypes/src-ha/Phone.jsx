import React, { useState } from "react";
import copy from "./copy.json";
export function StatusBar() {
  return (
    <div className="ak-status" aria-hidden="true">
      <span>9:41</span>
      <span className="ak-status-icons">
        <span className="ak-status-signal" />
        <span className="ak-status-battery" />
      </span>
    </div>
  );
}
const order = () => {
  let saved = localStorage.getItem("ha-order");
  if (saved) return JSON.parse(saved);
  let ids = [0, 1, 2, 3, 4, 5, 6];
  for (let i = 6; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  ids.push(7);
  localStorage.setItem("ha-order", JSON.stringify(ids));
  return ids;
};
export function Phone({ o, lang, t, scale, full, initial, invited }) {
  const big = scale > 1;
  const c = copy[lang],
    inline = o === "ha3",
    card = o === "ha4",
    early = o === "ha1",
    special = o === "ha5";
  const [step, go] = useState(initial);
  const [items, set] = useState(
    initial === "start" || initial === "usage" || invited
      ? []
      : ["milk", "bread", "eggs", "banana"],
  );
  const [answer, choose] = useState(null),
    [closed, hide] = useState(false),
    [yes, allow] = useState(true);
  const [name, rename] = useState(""),
    [stores, select] = useState([]),
    [exit, leave] = useState(false);
  const [checked, tick] = useState([]);
  const ask = yes && !invited && o !== "today";
  const steps = [
    "usage",
    ...(early && ask ? ["ask"] : []),
    "who",
    ...(!early && ask && !inline && !card ? ["ask"] : []),
    "name",
    "stores",
    "need",
    "account",
  ];
  const counted = full
    ? steps
    : steps.filter((s) => !["name", "stores", "need"].includes(s));
  const index = steps.indexOf(step),
    position = counted.indexOf(step);
  const next = () =>
    go(
      (step === "who" && steps[index + 1] === "name" && !full) ||
        (step === "ask" && !early && !full)
        ? "account"
        : steps[index + 1],
    );
  const previous = () =>
    go(
      step === "account" && !full
        ? ask && !early && !inline && !card
          ? "ask"
          : "who"
        : steps[index - 1] || "start",
    );
  const btn = (label, fn, id = "next", kind = "primary") => (
    <button className={kind} data-act={id} onClick={fn}>
      {label}
    </button>
  );
  const skip = (fn) => btn(c.onboardingSkip, fn, "skip", "secondary");
  const words = [
    "X",
    "LinkedIn",
    t("Friend or family", "Freunde oder Familie"),
    t(
      "App Store or Google Play search",
      "Suche im App Store oder bei Google Play",
    ),
    t("Google search", "Google-Suche"),
    t(
      "ChatGPT or another AI assistant",
      "ChatGPT oder ein anderer KI-Assistent",
    ),
    t("Reddit or another forum", "Reddit oder ein anderes Forum"),
    t("Other", "Sonstiges"),
  ];
  const follow = special && [2, 7].includes(answer);
  const question = (
    <section className={card ? "card" : inline ? "inline" : "question"}>
      {card && (
        <button
          className="dismiss"
          aria-label={t("Dismiss", "Schließen")}
          data-act="dismiss"
          onClick={() => hide(true)}
        >
          ×
        </button>
      )}
      <h3>
        {inline
          ? t("Where did you hear about us?", "Wo hast du von uns gehört?")
          : t(
              "Where did you first hear about Snacklist?",
              "Wo hast du zuerst von Snacklist gehört?",
            )}
      </h3>
      {!card && !inline && (
        <p>
          {t(
            "This helps us see which posts and recommendations bring people here.",
            "So sehen wir, über welche Beiträge und Empfehlungen Leute zu uns kommen.",
          )}
        </p>
      )}
      <div className={inline || card ? "chips" : "rows"}>
        {(o === "ha2" ? order() : words.map((_, i) => i)).map((i) => (
          <button
            key={i}
            data-source={i}
            aria-pressed={i === answer}
            onClick={() => {
              choose(inline && i === answer ? null : i);
              if (card) hide(true);
              else if (!inline && !(special && (i === 2 || i === 7))) next();
            }}
          >
            {words[i]}
          </button>
        ))}
      </div>
      {follow && (
        <label>
          {t("Who or where?", "Wer oder wo?")} · {t("optional", "freiwillig")}
          <input
            autoFocus
            maxLength="40"
            autoComplete="off"
            placeholder={
              big ? "" : t("Up to 40 characters", "Bis zu 40 Zeichen")
            }
          />
        </label>
      )}
    </section>
  );
  const names = {
    milk: c.marketStarterMilk,
    oil: c.marketStarterOil,
    salt: c.marketStarterSalt,
    paste: c.marketStarterPaste,
    bread: t("Bread", "Brot"),
    eggs: t("Eggs", "Eier"),
    banana: t("Bananas", "Bananen"),
  };
  const shopping = step === "list";
  const products = items.map((item, i) => (
    <button
      key={i}
      className="product"
      onClick={() =>
        shopping
          ? tick(
              checked.includes(i)
                ? checked.filter((k) => k !== i)
                : [...checked, i],
            )
          : set(items.filter((_, k) => k !== i))
      }
    >
      {shopping && <span>{checked.includes(i) ? "☑" : "▢"}</span>}
      {Object.hasOwn(names, item) && (
        <img alt="" src={"/synced/" + item + ".png"} />
      )}
      <span
        style={{ textDecoration: checked.includes(i) ? "line-through" : "" }}
      >
        {Object.hasOwn(names, item) ? names[item] : item}
      </span>
      {!shopping && <b>×</b>}
    </button>
  ));
  const add = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = e.currentTarget.elements.grocery;
        if (f.value.trim()) {
          set([...items, f.value.trim()]);
          f.value = "";
        }
      }}
    >
      <input
        name="grocery"
        aria-label={c.addFieldHint}
        placeholder={big ? "" : c.addFieldHint}
      />
      <button aria-label={t("Add", "Hinzufügen")}>＋</button>
    </form>
  );
  const settings = (
    <label>
      {c.listNameLabel}
      <input
        maxLength={60}
        value={name || c.listMain}
        onChange={(e) => rename(e.target.value)}
      />
    </label>
  );
  const shop = (
    <>
      <h3>{c.storesStepTitle}</h3>
      <p>{c.onboardingStoresHint}</p>
      <div className="chips">
        {["REWE", "Lidl", "Aldi", "dm"].map((s) => (
          <button
            key={s}
            aria-pressed={stores.includes(s)}
            onClick={() =>
              select(
                stores.includes(s)
                  ? stores.filter((x) => x !== s)
                  : [...stores, s],
              )
            }
          >
            {s}
          </button>
        ))}
      </div>
    </>
  );
  let body, footer;
  const n = items.length;
  switch (step) {
    case "start":
      body = (
        <>
          <div className="cover">
            <img src="/synced/last-drop.png" alt="" />
            <img src="/synced/sprig-full.png" alt="Snacklist" />
          </div>
          <h3>{c.marketLastDrop}</h3>
          <p>{c.marketRemember}</p>
          {btn(full ? t("Let's go", c.startGo) : c.startGo, () =>
            go(invited ? "join" : "usage"),
          )}
          {btn(c.startLogIn, () => go("login"), "login", "secondary")}
          <small>{t("Terms · Privacy policy", "AGB · Datenschutz")}</small>
        </>
      );
      break;
    case "usage":
      body = (
        <>
          <h3>{c.analyticsConsentTitle}</h3>
          <p>
            {c.analyticsConsentBody} <u>{c.analyticsConsentPrivacyLink}</u>.
          </p>
          {btn(c.analyticsAccept, () => {
            allow(true);
            go(early ? "ask" : "who");
          })}
          {btn(
            c.analyticsDecline,
            () => {
              allow(false);
              go("who");
            },
            "decline",
            "secondary",
          )}
        </>
      );
      break;
    case "ask":
      body = question;
      footer = (
        <>
          {follow && btn(c.onboardingNext, next)}
          {skip(() => {
            choose(null);
            next();
          })}
        </>
      );
      break;
    case "who":
    case "need":
      body = (
        <>
          {step === "who" && (
            <button className="product" onClick={() => go("settings")}>
              <span>
                {name || c.listMain}
                <small>{stores.join(" · ") || c.marketNameStores}</small>
              </span>
              <b>›</b>
            </button>
          )}
          {n ? (
            <>
              <h4>{c.needListTitle.replace("{count}", n)}</h4>
              {products}
            </>
          ) : (
            <div className="starters">
              {["oil", "milk", "salt", "paste"].map((k) => (
                <button data-add={k} key={k} onClick={() => set([k])}>
                  <img src={"/synced/" + k + ".png"} alt="" />
                  {names[k]}
                </button>
              ))}
            </div>
          )}
          {step === "who" && (
            <small>{n ? c.marketLocalDraft : c.marketLocalInfo}</small>
          )}
          {inline && ask && step === "who" && question}
        </>
      );
      footer = (
        <>
          {add}
          {btn(
            n
              ? t(
                  "Continue with " + n + (n === 1 ? " item" : " items"),
                  "Weiter mit " + n + (n === 1 ? " Artikel" : " Artikeln"),
                )
              : c.marketStartEmpty,
            next,
          )}
          {step === "who" &&
            btn(
              c.joinWithCode,
              () => {
                choose(null);
                go("join");
              },
              "join",
              "secondary",
            )}
        </>
      );
      break;
    case "settings":
      body = (
        <>
          {settings}
          {shop}
        </>
      );
      footer = btn(c.done, () => go("who"));
      break;
    case "name":
      body = (
        <>
          <h3>{c.flatNameTitle}</h3>
          <p>{c.nameBody}</p>
          {settings}
        </>
      );
      footer = btn(c.onboardingNext, next);
      break;
    case "stores":
      body = shop;
      footer = (
        <>
          {btn(c.onboardingNext, next)}
          {skip(next)}
        </>
      );
      break;
    case "account":
    case "login":
      body = (
        <>
          <h3>{step === "login" ? c.startLogIn : c.accountStepTitle}</h3>
          <p>{c.marketAccountSave}</p>
          {btn(c.signInWithGoogle, () => {
            if (step === "login") hide(true);
            go(step === "login" ? "list" : "invite");
          })}
          <small>
            {t(
              "Mock sign-in · no account created",
              "Simulation · kein echtes Konto",
            )}
          </small>
        </>
      );
      break;
    case "join":
      body = (
        <>
          <h3>{c.joinWithCode}</h3>
          <input aria-label="Code" defaultValue="DEMO42" />
          {btn(c.joinWithCode, () => {
            hide(true);
            set(["milk", "eggs"]);
            go("list");
          })}
        </>
      );
      break;
    case "invite":
      body = (
        <>
          <h3>{c.hintInviteTitle}</h3>
          <p>{name || c.listMain}</p>
          {btn(c.later, () => go("premium"))}
        </>
      );
      break;
    case "premium":
      body = (
        <>
          <h3>Snacklist Premium</h3>
          <p>
            {t(
              "Try Premium with your list.",
              "Teste Premium mit deiner Liste.",
            )}
          </p>
          {btn(c.later, () => go("list"))}
        </>
      );
      break;
    case "list":
      body = (
        <>
          {card && ask && !closed && question}
          <h4>{stores[0] || t("No store", "Kein Laden")}</h4>
          {products}
        </>
      );
      footer = (
        <>
          {add}
          <nav>
            <strong>☷ {t("List", "Liste")}</strong>
            <span>☰ {t("More", "Mehr")}</span>
          </nav>
        </>
      );
      break;
  }
  return (
    <div
      className="ak-phone"
      data-large={big}
      data-step={step}
      style={{ "--ts": scale }}
    >
      <div className="ak-phone-inner">
        <StatusBar />
        {step !== "start" && (
          <header>
            {shopping ? (
              <>
                <strong>{name || c.listMain} ⌄</strong>
                <span>⋯</span>
              </>
            ) : (
              <>
                <button
                  aria-label={t("Back", "Zurück")}
                  data-act="back"
                  onClick={
                    index >= 0
                      ? previous
                      : () =>
                          go(
                            step === "settings" || (step === "join" && !invited)
                              ? "who"
                              : "start",
                          )
                  }
                >
                  ←
                </button>
                <strong>
                  {index >= 0
                    ? c.onboardingProgress
                        .replace("{step}", position + 1)
                        .replace("{count}", counted.length)
                    : step === "settings"
                      ? c.marketNameStores
                      : "Snacklist"}
                </strong>
                <button
                  aria-label={t("Exit", "Beenden")}
                  onClick={() => leave(true)}
                >
                  ×
                </button>
              </>
            )}
          </header>
        )}
        {index >= 0 && (
          <div className="track">
            <div
              style={{ width: ((position + 1) / counted.length) * 100 + "%" }}
            />
          </div>
        )}
        <div className="scroll" key={step}>
          {step === "who" && <h3>{c.flatFirst}</h3>}
          {body}
          {big && footer && <footer>{footer}</footer>}
        </div>
        {!big && footer && <footer>{footer}</footer>}
        {exit && (
          <div className="exit">
            <h3>{c.onboardingExitTitle}</h3>
            <p>{c.onboardingExitBody}</p>
            {btn(c.onboardingExitStay, () => leave(false))}
            {btn(
              c.onboardingExitDiscard,
              () => {
                leave(false);
                go("start");
                set([]);
                choose(null);
                rename("");
                select([]);
              },
              "discard",
              "secondary",
            )}
          </div>
        )}
      </div>
    </div>
  );
}
