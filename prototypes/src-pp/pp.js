const $ = (q) => document.querySelector(q);
const names = ["Today", "PP1", "PP2", "PP3", "PP4", "PP5"];
const screens = ["Success", "Renewing", "Cancelled", "Expired", "Free · More"];
const params = new URLSearchParams(location.search);
let n = Math.max(
  0,
  names.map((x) => x.toLowerCase()).indexOf(params.get("o") || "pp1"),
);
let state = [1, 2, 3, 4].find((i) => String(i) === params.get("s")) || 0,
  dark = params.get("theme") === "dark",
  large = params.get("text") === "310";
let rows = await fetch("/src-pp/metrics.json").then((r) => r.json());
const concepts = [
  [
    "Today",
    "Payment returns to the sales page. The current subscription competes with Lifetime. More has a plain Premium row.",
  ],
  [
    "Premium pass",
    "A mascot welcome becomes a reusable membership card. Free accounts see a preview of the pass.",
  ],
  [
    "Plan timeline",
    "Trace the payment and next billing date. More leads with annual cost and cancellation terms.",
  ],
  [
    "First recipe",
    "Try a pizza example after payment or from More. Management keeps setup help below billing.",
  ],
  [
    "Itemised receipt",
    "Keep a compact payment record with expandable billing help. More explains what stays free.",
  ],
  [
    "Customer Center first",
    "A quick thank-you leads straight to self-service. More places a compact upgrade shortcut beside account settings.",
  ],
];
const art = (name, w = 96) =>
  `<img alt="" width="${w}" src="/synced/${name}.png">`;
const btn = (label, to, cls = "primary") =>
  `<button class="${cls}" data-go="${to}">${label}</button>`;
const box = (inner, cls = "") => `<div class="box ${cls}">${inner}</div>`;
const title = (t) => `<h3>${t}</h3>`;
const date = "8 Jan 2028",
  price = "€24.99",
  year = price + " / year",
  lifetime = "€149.99 once";
const manage = () =>
  btn("Manage or cancel subscription", "center", "manage primary");
const policy =
  "Cancel in Apple Subscriptions before renewal. Access lasts through the paid period.";
const example = () =>
  box(
    "<small>Your AI chat · Example</small>" +
      title("Pizza Margherita") +
      '“We have basil. Add the rest to our list.”<div class="foods">' +
      ["dough", "tomatoes", "cheese"].map((f) => art(f, 56)).join("") +
      "</div>Pizza dough, tomatoes, mozzarella",
    "highlight",
  );
const store = () => btn("Review yearly plan", "buy");
const restore = () => btn("Restore purchases", "restore", "link");
const help = () => btn("Refund help", "refund", "link");
function today() {
  if (state === 4) return more();
  const active = state < 3;
  return (
    example() +
    "<center>" +
    title("From AI chat to shopping cart") +
    "Connect your own AI assistant to add missing ingredients straight from chat.<p>AI assistant not included.</p>" +
    btn("Check compatibility", "demo", "link") +
    "</center>" +
    (active
      ? box(
          "Snacklist Premium active (yearly, " +
            (state === 2 ? "Ends on " : "renews on ") +
            date +
            ")",
          "highlight",
        ) +
        (state === 2
          ? ""
          : "You already have a subscription. It keeps running and being billed after the one-time purchase until it is cancelled. The rest of the paid period isn’t refunded automatically. You can cancel it in Manage subscription. Snacklist can’t cancel it.") +
        btn("Manage or cancel subscription", "apple", "link manage")
      : "") +
    (!active ? box("Yearly · €24.99 per year incl. VAT", "highlight") : "") +
    box("Lifetime · €149.99 one-time incl. VAT", active ? "highlight" : "") +
    "Premium is for your account. Sharing stays free." +
    (active
      ? " Pay once, no subscription."
      : " Renews automatically every year until you cancel. " + policy) +
    btn(
      active ? "Buy Lifetime · €149.99" : "Subscribe · €24.99 / year",
      active ? "life" : "buy",
    ) +
    restore() +
    "Details · Terms · EULA · Privacy" +
    (active ? help() : "")
  );
}
const promise =
  "Connect your own AI assistant to update any of your lists. Assistant not included.";
function timeline(first, last) {
  return box(
    '<div class="track"><div>' + first + "</div><div>" + last + "</div></div>",
  );
}
const pass = (label, sub) =>
  box(
    art("pickle", 128) +
      "<small>Snacklist Premium · Yearly</small>" +
      (label === "Cancelled" ? title(label) : "<h2>" + label + "</h2>") +
      sub,
    "pass",
  );
function receipt(label, sub) {
  return box(
    "<small>App Store · Snacklist Premium</small>" +
      title(label) +
      "<hr>" +
      (state >= 2 ? "Last yearly payment · €24.99" : "Yearly plan · " + year) +
      "<hr>" +
      sub,
    "receipt",
  );
}
function success() {
  const renewal = "Renews on " + date;
  const message = "Welcome to Premium!";
  const paid = "Paid €24.99 incl. VAT";
  const detail = year + " · " + renewal;
  const hero = [
    "",
    pass(message, detail) +
      "<p>Thanks for supporting Snacklist. Your plan covers all your lists.</p>",
    "<center>" +
      art("dinner", 144) +
      "<h2>A year of Premium!</h2></center>" +
      timeline(
        "<b>8 Jan 2027 · Today</b><br>" + paid + " · Yearly Premium",
        "<b>" + renewal + "</b><br>" + year + " automatically",
      ),
    "<h2>Premium is active!</h2>Try your first recipe with your own AI assistant. Assistant not included." +
      example() +
      box("Yearly · " + year + "<br>" + renewal),
    "<center>" +
      art("pickle", 112) +
      "<h2>Thanks for subscribing!</h2></center>" +
      receipt(paid, renewal),
    box(
      art("connect-front", 160) +
        "<h2>You’re all set!</h2>Snacklist Premium · Yearly<br>" +
        detail,
      "pass",
    ) +
      "Your lists are ready to connect to your own AI assistant. Assistant not included.",
  ][n];
  return (
    '<div class="celebrate">' +
    hero +
    "</div><small>" +
    policy +
    "</small>" +
    (n === 5
      ? manage() + btn("Back to list", "list", "link")
      : btn(
          n === 3 ? "Try the example" : "Back to list",
          n === 3 ? "demo" : "list",
        ) + btn("Manage or cancel subscription", "center", "link manage"))
  );
}
function plan() {
  const off = state === 2,
    expired = state === 3;
  const status = expired ? "Expired" : off ? "Cancelled" : "Active";
  const when = expired
    ? "Ended on 8 Jan 2027"
    : (off ? "Ends on " : "Renews on ") + date;
  const cost = expired
    ? "Previous plan · Yearly"
    : off
      ? "Yearly · No further charge"
      : year;
  const note = expired
    ? "You’re on Free. You can still share your lists."
    : off
      ? "Keep using Premium until then. You won’t be billed again."
      : "Apple bills you automatically each year.";
  const summary = [
    "",
    pass(
      status,
      (expired ? "Previous plan" : off ? "No further charge" : cost) +
        "<br><b>" +
        when +
        "</b>",
    ),
    title("Yearly · " + status) +
      timeline(
        expired ? "Previous plan expired" : "8 Jan 2027 · Paid €24.99",
        "<b>" + when + "</b><br>" + cost,
      ),
    title("Your assistant access") +
      box(
        "<small>Premium · " + status + "</small>" + title(when) + cost,
        "highlight",
      ),
    receipt(status, when),
    title(status) + "<b>" + when + "</b><br>" + cost,
  ][n];
  const offer = box(
    title("Prefer a one-time purchase?") +
      "Premium Lifetime · " +
      lifetime +
      " incl. VAT. No subscription. Pay now for this account. Unused time isn’t automatically refunded." +
      btn("Review Lifetime", "life", "secondary"),
    "highlight",
  );
  return (
    summary +
    "<p>" +
    note +
    "</p>" +
    (expired
      ? store() + restore()
      : (off ? btn("View subscription", "center") : manage()) +
        "<small>Apple handles subscription changes.</small>") +
    (off ? offer : "") +
    (n === 3 && !expired
      ? box(
          art("connect-front", 80) +
            title("Integrations & Access") +
            btn("How to connect an assistant", "demo", "link"),
        )
      : "") +
    (n === 4
      ? "<details><summary>Billing and refunds</summary>Find receipts in App Store purchase history." +
        help() +
        "</details>"
      : help())
  );
}
function more(subscriber = false) {
  const symbols = [
    "M4 20v-2a8 6 0 0 1 16 0v2 M16 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    "M12 21 3 12C-3 4 7 0 12 7c5-7 15-3 9 5Z",
    "M8 3v5m8-5v5M5 8h14v4a7 7 0 0 1-14 0ZM12 19v3",
    "M3 6h9m4 0h5M3 12h3m4 0h11M3 18h10m4 0h4M12 4h4v4h-4zM6 10h4v4H6zM13 16h4v4h-4z",
    "M4 17h16l-2-4V9a6 6 0 1 0-12 0v4zM10 20h4",
    "M4 20V9m8 11V4m8 16v-7",
  ];
  const glyph = (c) => {
    const path = symbols[["◎", "♡", "↗", "⚙", "◷", "◫"].indexOf(c)];
    return path
      ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
      : c;
  };
  const row = (icon, t, h = "") =>
    `<div class="row"><i>${glyph(icon)}</i><div>${t}${h ? "<small>" + h + "</small>" : ""}</div><b>›</b></div>`;
  const group = (s) => box(s, "group");
  const account = row("◎", "Account");
  const promo = [
    "",
    art("pickle", 80) +
      title("Get Snacklist Premium") +
      "Connect your own AI assistant · " +
      year,
    title("Premium · " + year) +
      "Renews yearly. Cancel in Apple Subscriptions.",
    art("dinner", 88) +
      title("Plan pizza night") +
      "Preview Premium with your own AI assistant.",
    title("Sharing stays free") +
      "Premium adds assistant connections for " +
      year +
      ".",
    "<b>Upgrade to Premium</b><br>" + year,
  ][n];
  const card =
    n && !subscriber
      ? btn(
          promo +
            "<strong>" +
            (n === 3 ? "See example" : "View plan") +
            " ›</strong>",
          n === 3 ? "demo" : "buy",
          "promo",
        )
      : btn(row("♡", "Snacklist Premium"), "premium", "ordinary");
  return (
    (n === 1 && !subscriber ? card + group(account) : group(account + card)) +
    group(row("↗", "Integrations & Access", "Assistants and connected apps")) +
    group(
      row("⚙", "Settings", "List colour, appearance and language") +
        row("◷", "Notifications & Reminders") +
        row("◫", "Usage data"),
    ) +
    group(
      row("?", "Tips") +
        row("✎", "Send feedback") +
        row("☆", "Rate Snacklist") +
        row("ⓘ", "Help"),
    ) +
    group(
      ["Imprint", "Privacy policy", "Terms", "Apple EULA", "Licences"]
        .map((t) => row("·", t))
        .join(""),
    ) +
    group(row("↪", "Sign out"))
  );
}
function extra(page) {
  switch (page) {
    case "more":
      return more(state < 3);
    case "list":
      return (
        "<h2>Shopping list</h2>" +
        box(
          ["milk", "eggs", "bread"]
            .map((f) => '<div class="row">' + art(f, 48) + f + "</div>")
            .join(""),
        ) +
        btn("More", "more")
      );
    case "demo":
      return (
        example() +
        box(
          title("Shopping list · Demo") +
            ["Pizza dough", "Tomatoes", "Mozzarella"]
              .map(
                (item) =>
                  '<label><input type="checkbox"> <span>' +
                  item +
                  "</span></label>",
              )
              .join(""),
        ) +
        promise +
        "<p>Open Integrations & Access to check compatibility and connect an assistant.</p>" +
        (state >= 3 ? store() : btn("Back to list", "list"))
      );
    case "buy":
      return (
        title("Snacklist Premium") +
        promise +
        box(
          title(year + " incl. VAT") +
            "For your account. Renews automatically every year. " +
            policy,
          "highlight",
        ) +
        btn("Preview Apple purchase", "checkout") +
        restore()
      );
    case "checkout":
      return (
        title("Apple purchase · Simulation") +
        "Only a confirmed yearly purchase with active access leads to the welcome screen." +
        btn("Simulate confirmed purchase", "success")
      );
    case "life":
      return (
        title("Premium Lifetime") +
        lifetime +
        " incl. VAT for this account. No recurring fee. This purchase does not cancel any subscription or automatically refund unused time." +
        btn("Preview Apple purchase", "stop")
      );
    case "center":
      return (
        title("Customer Center · Preview") +
        "RevenueCat manages the handoff. Apple confirms any changes." +
        btn(
          state === 2
            ? "View in Apple Subscriptions"
            : "Continue to Apple Subscriptions",
          "apple",
        ) +
        help()
      );
    case "apple":
      return (
        title("Apple Subscriptions · Handoff") +
        "In the Apple sheet, select Snacklist and confirm changes there. Returning alone doesn’t change your plan." +
        btn("Return unchanged", "back") +
        (state === 2
          ? ""
          : btn("Simulate verified cancellation", "cancelled", "secondary"))
      );
    case "restore":
      return (
        title("Restore purchases") +
        "RevenueCat would check the App Store receipt for this account."
      );
    case "refund":
      return (
        title("Refund help") +
        "To request a refund for an Apple purchase, visit reportaproblem.apple.com. Apple reviews the request."
      );
    case "stop":
      return (
        title("Apple confirmation") + "Simulation ends here. No payment taken."
      );
  }
}
let page = "";
function go(target) {
  if (target === "cancelled" || target === "success") {
    state = target === "success" ? 0 : 2;
    page = "";
  } else if (target === "premium") {
    page = state >= 3 ? "buy" : "";
    if (state < 2) state = 1;
  } else page = target === "back" ? "" : target;
  render();
}
function render() {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const options = [names, screens, ["Light", "Dark"], ["100%", "310%"]];
  $("#controls").innerHTML = options
    .map(
      (set, i) =>
        "<div>" +
        set
          .map(
            (label, j) =>
              `<button data-set="${i}" data-index="${j}" aria-pressed="${[n, state, +dark, +large][i] === j}">${label}</button>`,
          )
          .join("") +
        "</div>",
    )
    .join("");
  history.replaceState(
    null,
    "",
    "?o=" +
      names[n].toLowerCase() +
      "&s=" +
      state +
      "&theme=" +
      (dark ? "dark" : "light") +
      "&text=" +
      (large ? 310 : 100),
  );
  $("#intro").innerHTML =
    "<small>" +
    names[n] +
    " / " +
    screens[state] +
    "</small><h2>" +
    concepts[n][0] +
    "</h2>" +
    concepts[n][1];
  const phone = $(".phone");
  phone.classList.toggle("large", large);
  const menu = page === "more" || (!page && state === 4);
  const body = page
    ? extra(page)
    : !n
      ? today()
      : state === 4
        ? more()
        : state === 0
          ? success()
          : plan();
  phone.innerHTML =
    '<div class="status">9:41 <span>▴▴▴ &nbsp; ◒ &nbsp; ▰</span></div><div class="scroll"><article>' +
    (menu || page === "list"
      ? ""
      : '<div class="bar">' +
        btn("‹", page ? "back" : "more", "back") +
        "Snacklist Premium</div>") +
    body +
    "</article></div><nav>" +
    btn("☷ &nbsp; List", "list", page === "list" ? "selected" : "") +
    btn("☰ &nbsp; More", "more", page !== "list" ? "selected" : "") +
    "</nav>";
  $(".back")?.setAttribute("aria-label", "Back");
  $(".scroll").scrollTop = 0;
  $(".scroll").tabIndex = 0;
  $("#results").innerHTML =
    "<table><thead><tr><th>Plan</th><th>Taps</th><th>Date / €</th><th>Lifetime¹</th><th>Height</th><th>Clips</th></tr></thead><tbody>" +
    rows
      .map(
        (r, i) =>
          `<tr class="${i === n ? "current" : ""}"><td><button data-set="0" data-index="${i}">${names[i]}</button></td><td>${r.taps}</td><td>${r.visible}</td><td>${r.only ? "Yes" : "No"}</td><td>${r.heights[state].join(" / ")}</td><td>${r.clips}</td></tr>`,
      )
      .join("") +
    "</tbody></table><small>¹ Only after cancellation. Heights show " +
    screens[state] +
    ".</small>";
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.go) return go(b.dataset.go);
  const j = +b.dataset.index;
  switch (+b.dataset.set) {
    case 0:
      n = j;
      break;
    case 1:
      state = j;
      break;
    case 2:
      dark = !!j;
      break;
    case 3:
      large = !!j;
      break;
  }
  page = "";
  render();
});
render();
