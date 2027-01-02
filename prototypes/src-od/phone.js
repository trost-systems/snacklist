const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (a, label, v = "", pressed, cls = "") =>
  `<button class="${cls}" data-act="${a}" data-v="${esc(v)}" ${pressed === undefined ? "" : 'aria-pressed="' + pressed + '"'}>${label}</button>`;
const primary = (a, label, v) => btn(a, label, v, undefined, "primary");
const art = (name, size = 64) =>
  `<img width="${size}" height="${size}" alt="" src="../../synced/${name}.png">`;
const title = (x) => `<h2 tabindex="-1">${x}</h2>`;
const parse = (x) =>
  x
    .split(/[,;\n]+/)
    .map((x) => x.replace(/^\s*[-•+*✓ ]+/, "").trim())
    .filter(Boolean);
function toggle(a, n) {
  a.includes(n) ? a.splice(a.indexOf(n), 1) : a.push(n);
}
const days = () =>
  t(
    "Monday Tuesday Wednesday Thursday Friday Saturday Sunday",
    "Montag Dienstag Mittwoch Donnerstag Freitag Samstag Sonntag",
  )
    .split(" ")
    .concat(t("It varies", "Kein fester Tag"));
const shopping = () => s.days.map((x) => days()[x]).join(", ");
const pad = (x) => String(x).padStart(2, "0");
const when = (before = s.before, h = s.hour, m = s.minute) =>
  `${(s.days[0] === 7 ? [s.anchor] : s.days).map((x) => days()[(x + 7 - Number(before)) % 7].slice(0, de ? 2 : 3)).join(", ")} ${pad(h)}:${pad(m)}`;
function chips() {
  return (o === 3 || !o) && s.items.length
    ? `<small>${s.pasted ? t("Pasted", "Eingefügt") : t("Items", "Artikel")} · ${s.items.length}</small><div class="wrap">${s.items.map((x) => `<span class="chip">${esc(x)}</span>`).join("")}</div>`
    : "";
}
function day() {
  return (
    title(
      o === 5
        ? t("Which days do you shop?", "An welchen Tagen kaufst du ein?")
        : t("When do you usually shop?", "Wann kaufst du meistens ein?"),
    ) +
    (o === 5
      ? `<small>${t("Choose one or more days.", "Wähle einen oder mehrere Tage.")}</small>`
      : "") +
    `<div class="choices">${days()
      .map((x, i) =>
        btn(
          "day",
          `${x}<span>${s.days.includes(i) ? "✓" : o === 5 ? "＋" : "›"}</span>`,
          i,
          s.days.includes(i),
        ),
      )
      .join("")}</div>`
  );
}
function wheel(k, count) {
  const label = k === "hour" ? t("Hour", "Stunde") : t("Minute", "Minute");
  return `<div class="wheel" tabindex="0" role="spinbutton" aria-label="${label}" aria-valuemin="0" aria-valuemax="${count - 1}" aria-valuenow="${s[k]}" data-wheel="${k}">${Array.from({ length: count }, (_, i) => `<div>${pad(i)}</div>`).join("")}</div>`;
}
function setupWheels() {
  for (const el of document.querySelectorAll(".wheel")) {
    const k = el.dataset.wheel,
      h = el.firstChild.offsetHeight;
    const change = (i) => {
      // A queued scroll can fire after navigating to the next question.
      if (!el.isConnected) return;
      s[k] = Math.max(0, Math.min(el.childElementCount - 1, i));
      el.setAttribute("aria-valuenow", s[k]);
      document.querySelector("#time").textContent = when();
    };
    el.scrollTop = h * s[k];
    el.onscroll = () => change(Math.round(el.scrollTop / h));
    el.onclick = (e) => {
      if (e.target !== el) {
        change(+e.target.textContent);
        el.scrollTop = h * s[k];
      }
    };
    el.onkeydown = (e) => {
      if (["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        change(s[k] + (e.key === "ArrowUp" ? 1 : -1));
        el.scrollTop = h * s[k];
      }
    };
  }
}
function reminder() {
  const varies = s.days[0] === 7;
  return `<div class="stack">${title(t("Set a reminder?", "Erinnerung einstellen?"))}
 ${
   varies
     ? `<label>${t("Use this shopping day", "Einkaufstag dafür")} <select>${days()
         .slice(0, 7)
         .map(
           (x, i) =>
             `<option value="${i}" ${s.anchor === i ? "selected" : ""}>${x}</option>`,
         )
         .join("")}</select></label>`
     : `<strong>${shopping()}</strong>`
 }
 <small>${c.r2Guest}</small>
 ${
   o === 4 && !s.custom
     ? `<div class="wrap">${primary("preset", when(true, 18, 0), 1)}${primary("preset", when(false, 9, 0), 0)}${btn("custom", t("Custom", "Eigene Zeit"))}</div>`
     : `<div class="pair">${btn("offset", t("Day before", "Am Vortag"), 1, s.before)}${btn("offset", t("On the day", "Am selben Tag"), 0, !s.before)}</div>
 <div class="clock">${wheel("hour", 24)}<b>:</b>${wheel("minute", 60)}</div>
 ${primary("save", c.r2Save + ' · <span id="time">' + when() + "</span>")}`
 }
 ${overlay ? "" : btn("no", t("No reminder", "Keine Erinnerung"))}</div>`;
}
const people = () => [
  c.r2Me,
  t("Partner", "Partner oder Partnerin"),
  t("Family", "Familie"),
  t("Flatmates", "WG"),
];
function marketIcon(x) {
  const key = [
    "eggs",
    "milk",
    "bread",
    "banana",
    "tomatoes",
    "cheese",
    "pasta",
  ].find((k, i) =>
    [
      /eggs|eier/i,
      /milk|milch/i,
      /bread|brot/i,
      /banan/i,
      /tomat/i,
      /cheese|käse/i,
      /pasta|nudeln/i,
    ][i].test(x),
  );
  return art(key || "bag", 36);
}
function rows() {
  return s.items.length
    ? `<div class="choices">${s.items.map((x, i) => btn("tick", `${marketIcon(x)}<span>${esc(x)}</span><b>${s.done.includes(i) ? "✓" : "○"}</b>`, i, s.done.includes(i))).join("")}</div>`
    : `<small>${c.r2Empty}</small>`;
}
function list() {
  return (
    title(c.listMain) +
    `<div class="pair"><input aria-label="${c.tripItemName}" placeholder="${c.tripItemName}">${primary("add", "＋")}</div>${rows()}${s.remind ? `<p>${when()} · ${c.r2Pending}</p>` : ""}${[c.r2Live, c.joinWithCode, c.r2Device].map((x) => btn("account", x)).join("")}`
  );
}
function pay() {
  const intro = title(c.premiumTitle);
  const body = `<p>${c.premiumBenefitAi}</p><small>${c.r2Assistant}</small>`;
  if (!o)
    return (
      intro +
      body +
      art("dinner", 110) +
      `<p>${c.premiumDemoDescription}</p>` +
      primary("account", c.r2Buy) +
      btn("close", c.r2Free)
    );
  const strip = `<div class="strip">${esc(s.items.slice(0, 2).join(" · ") || c.r2Empty)}${s.items.length > 2 ? " +" + (s.items.length - 2) : ""}<br>${s.remind ? when() : t("No reminder", "Keine Erinnerung")}</div>`;
  const plans = ["Yearly", "Monthly", "Lifetime"]
    .map((k, i) =>
      primary(
        "account",
        c["premiumBuy" + k].replace(
          "{price}",
          (cents[i] / 100).toLocaleString(de ? "de-DE" : "en-US", {
            style: "currency",
            currency: de ? "EUR" : "USD",
          }),
        ),
        k,
      ),
    )
    .join("");
  return (
    (o === 1 ? art("sprig-full", 96) : o === 2 ? strip : "") +
    intro +
    (o === 4
      ? `<strong>${people()[s.who]} · ${shopping()}</strong><p>${s.who ? t("Plan meals together. Ask your assistant to add the missing ingredients.", "Plant gemeinsam. Lass deine KI fehlende Zutaten ergänzen.") : c.premiumBenefitAi}</p><small>${c.r2Assistant}</small>`
      : body) +
    `<small>${t("Subscriptions renew yearly or monthly until cancelled in the store. Lifetime is a one-time purchase.", "Abos verlängern sich jährlich oder monatlich bis zur Kündigung im Store. Lifetime ist ein Einmalkauf.")}</small>${plans}`
  );
}
function screen() {
  if (overlay === "account")
    return (
      title(c.r2Account) +
      `<p>${t("Account preview only. Nothing will be sent or charged.", "Nur Vorschau. Es wird nichts gesendet oder berechnet.")}</p>` +
      primary("cancel", c.cancel)
    );
  if (overlay === "preview")
    return (
      title(c.r2Preview) +
      esc(s.items.join(", ") || c.r2Empty) +
      primary("shared", c.onboardingNext) +
      btn("cancel", c.cancel)
    );
  if (overlay === "picker")
    return day() + (s.days.length ? reminder() : "") + btn("cancel", c.cancel);
  switch (step) {
    case "entry":
      return (
        (o ? art("bag", 86) : "") +
        title(
          o
            ? t("What’s on your list?", "Was steht auf deiner Liste?")
            : c.r2Entry,
        ) +
        `<p>${c.r2Split}</p><textarea rows="4" aria-label="${c.r2Entry}" placeholder="${o ? t("6 eggs, 2x milk, ...", "6 Eier, 2x Milch, ...") : c.r2Hint}">${esc(s.raw)}</textarea><div aria-live="polite" id="chips">${chips()}</div>` +
        (o === 5
          ? `<div class="wrap">${t(
              ["Milk", "Bread", "Eggs", "Bananas"],
              ["Milch", "Brot", "Eier", "Bananen"],
            )
              .map((x) => btn("staple", marketIcon(x) + x, x))
              .join("")}</div>`
          : "") +
        (!o ? btn("account", c.joinWithCode) : "")
      );
    case "day":
    case "inline":
      return day() + (o === 3 && s.days.length ? reminder() : "");
    case "reminder":
      return reminder();
    case "partner":
    case "household":
      return (
        title(
          o ? t("Who do you shop with?", "Mit wem kaufst du ein?") : c.r2Who,
        ) +
        (o ? people() : [c.r2Turns, c.r2Together, c.r2Me])
          .map((x, i) => btn("who", x, i))
          .join("")
      );
    case "handoff":
      return (
        title(c.r2Handoff) +
        esc(s.items.join(", ") || c.r2Empty) +
        primary("account", c.r2Live) +
        btn("preview", c.r2Text) +
        btn("next", c.r2Later)
      );
    case "heard":
      return (
        title(c.heardAboutTitle) +
        `<div class="choices">${"Instagram Youtube Tiktok Friend Store Google Ai Forum X Linkedin Other"
          .split(" ")
          .map((k) => btn("heard", c["heardAbout" + k], k, s.source === k))
          .join("")}</div>`
      );
    case "labor":
      return `<div class="labor">${art("pickle", 124)}${title(c.r2Setup)}${o === 4 ? people()[s.who] + " · " + shopping() : ""}<progress></progress></div>`;
    case "pay":
      return pay();
    case "consent":
      return (
        title(c.r2Title) +
        (o
          ? `<p>${t("Share how you found us and whether you pasted a list with PostHog in the EU for 12 months? No groceries or exact times.", "Dürfen wir Quelle und Einfügeart für 12 Monate mit PostHog in der EU teilen? Keine Artikel oder Uhrzeiten.")}</p><small>${t("Your random ID can be linked to your account after sign-in. Withdraw in Settings to delete these answers.", "Nach Anmeldung kann deine Zufalls-ID mit deinem Konto verknüpft werden. Widerruf in den Einstellungen löscht die Antworten.")}</small>`
          : `<p>${c.r2Answers}</p><p>${c.r2Policy}</p><p>${c.r2Refusal}</p>`) +
        primary("consent", c.r2Yes, 1) +
        primary("consent", c.r2No, 0)
      );
    case "offer":
      return (
        title(c.r2Day) +
        c.r2Want +
        c.r2Guest +
        primary("picker", c.r2Pick) +
        btn("next", c.skipStores)
      );
    case "list":
      return list();
  }
}
function phone(i) {
  const sheet = !overlay && step === "pay" && o === 5;
  const question = i < flows[o].indexOf("labor") && !overlay;
  const next = step === "entry" || (step === "day" && o === 5);
  return `<div class="bar">${question && i ? btn("back", "‹ " + t("Back", "Zurück")) : art("pickle", 38)}<b>Snacklist</b>${question ? `<span>${i + 1} / ${flows[o].indexOf("labor")}</span>` : ""}</div>
 ${question ? `<div class="track"><div style="width:${(100 * (i + 1)) / flows[o].indexOf("labor")}%"></div></div>` : ""}
 ${sheet ? `<div inert class="under">${title(c.listMain)}${rows()}</div>` : ""}
 <div class="surface ${sheet ? "sheet" : ""} ${o === 3 && step === "pay" ? "compact" : ""}">
 ${!overlay && step === "pay" ? "<footer>" + primary("close", c.close) + "</footer>" : ""}
 <div class="scroll">${screen()}</div>
 ${!overlay && next ? `<footer><button class="primary" data-act="next" ${step === "day" && !s.days.length ? "disabled" : ""}>${c.onboardingNext} →</button></footer>` : ""}
 ${!overlay && step === "heard" ? "<footer>" + btn("heard", c.skipStores, "skip") + "</footer>" : ""}
 </div>`;
}
