# Snacklist features for writers

What Snacklist does today, in plain words, with the exact button and screen labels in German and English. Snacklist PM and anyone writing emails, site copy or instructions reads this file. The checks behind each section are the other files in this folder.

## Current verification scope

The 28 December 2026 source review at `6268578e` confirmed that the app always uses Market and individual lists. Ignore older instructions to enable these pilots. Separate availability rules still apply to integrations, purchases and device features. A local test does not establish that a feature is published.

## How to use this

- Describe only what a section says the app does. If it is not here, ask before you write it.
- Copy labels exactly, with their quotes and punctuation: German „…“, English "…". The app shows German or English depending on the phone's language, or on Mehr → Einstellungen → Sprache.
- Check each section's **Never claim** list and the global list below before you send anything.
- **Unverified** means nobody could prove it from the code or a test run. Leave it out, or ask.
- Each section ends with the date and the code version it was last checked against. If the app changed after that date, the section can be out of date.
- Short how-to clips (GIF for emails, MP4/WebM for the site, PNG fallback) exist for many features; ask for one, and always give the GIF its alt text and link the PNG as a fallback.

## The name

The app is called Snacklist. It used to be called Hummlist. The app, its Siri phrases, the site and the help pages say Snacklist. The site is at snacklist.app and the web app at app.snacklist.app. hummlist.com redirects to snacklist.app, and app.hummlist.com still shows the web app for old links. The Alexa skill (its name and „Alexa, sag Snacklist, …“), the mail addresses (support@snacklist.app, hello@snacklist.app) and the AI assistants' address https://mcp.snacklist.app say Snacklist too. Those three were checked in our documents, not in use. Never write the old addresses in new copy. Never write „Humm“ or „Snack“ alone as the name.

**Last verified.** 18 November 2026, code version 0ca5dcc9, in the web app (German).

## Never claim (everywhere)

- That Snacklist Premium can be bought, or any price, plan, trial or discount. Yearly and Lifetime are not on sale until the 1 December 2026 publish. AI assistants and the API already need the account's own Snacklist Premium (since 24 November 2026); testers keep their access. Siri and Alexa stay free. „Verlauf“ (EN "History") and the planned-and-added comparison after a shopping trip are switched off for everyone, so never name either as a Premium benefit or as something to unlock.
- That Siri or Alexa need Premium. They stay free. AI assistants and the API already need the account's own Snacklist Premium in production (since 24 November 2026); testers keep their access. Never write that Siri or Alexa need Premium.
- That Snacklist is „kostenlos“ (EN "free") without saying that Premium is optional. The site's comparison with Bring says „Kostenlos nutzbar, ohne Werbung. Premium ist optional.“
- Siri with no first tap, or a phrase that names the item ("Add to Snacklist", "Add milk to Snacklist", "What's on my Snacklist?", "Show my Snacklist", „Füge etwas zu Snacklist hinzu“, „Füge Milch zu Snacklist hinzu“, „Was steht auf meiner Snacklist?“, „Zeig meine Snacklist“, and their synonyms). Those natural phrases may be named only once the 1.0.2 build (1652 or later, with #815) is live in the App Store, confirmed by Snacklist Ops' read-back. No text promises them before that. What works today, after one tap on Allow the first time iOS asks whether you want to use Snacklist with Siri (German „Möchtest du „Snacklist“ mit Siri benutzen?“, tip Erlauben): "Snacklist add" (Siri then asks for the item), "Snacklist what's on the list" and "Open my Snacklist". German: „Snacklist, füge etwas hinzu“, „Snacklist, was steht drauf“, „Öffne meine Snacklist“. The optional Shortcut you set up yourself was voice-tested in German and English on 3 December 2026, on build 1652 (commit 73670072, ships as 1.0.2). On "Add X to Snacklist" (and the German item phrases), iOS may show a Snacklist-or-Notes card the user has to tap.
- That the Alexa skill needs Premium or an invitation. It passed Amazon certification and has been live in the Alexa Skill Store worldwide since 2026-11-16, in German and English.
- Store logos or chain colours, official store layouts, prices, offers or opening hours. Store names are plain names; walking orders are researched defaults.
- A code to type from an email for sign-in. Sign-in emails contain a link, and the only code in Snacklist is the 8-character list invite code.
- The Home Screen widget as available. It is built for iPhone and Android, but its announcement waits for a test on real phones (see "Home Screen widget").
- Apple Watch, Google Assistant, Android voice assistants, recipes, meal plans or price tracking. Never promise push notifications in the browser or guaranteed delivery on phones.
- That the microphone (dictation) works in the browser. It is in the iPhone and Android apps only.
- Real people's names or lists. Clips and screenshots use fictional households: the landing videos of adding and ticking off and of two phones in sync, and the store screenshots, show „Unser Haushalt“ (EN: "Our Home") with Anna and Jonas; the voice video and the how-to clips show the Brandt family (Mia); the AI chat video shows Sam in „Sams Wohnung“.
- AI products or their makers (ChatGPT, OpenAI, Claude, Anthropic) as examples, claims or praise. Write „KI-Assistenten, die MCP unterstützen“ / "AI assistants that support MCP". They are named only (a) in setup instructions (the Claude guide, the app's help text for AI assistants), (b) in the trademark notice in the imprint, and (c) in the one landing section and the one More › Integrationen & Zugänge line that scripts/brand-names.allow.json lists, for ChatGPT and Claude only while docs/store/BRAND_LIVE.md marks that brand Live=yes (BN-1 point 1), and for Claude on the landing page only with Anthropic's written OK for the exact wording (BN-1 point 3; the in-app line needs no OK). The More line also stays off until the server switch in docs/store/BRAND_LIVE.md ("The in-app Claude line") is on; ChatGPT's row being yes does not show it. Wording for (c): „in ChatGPT“ / "in ChatGPT", „in Claude“ / "in Claude", „für ChatGPT“, „mit ChatGPT nutzen“; always „mit Snacklist Premium“ / "with Snacklist Premium" and, until the day-of check shows every plan and country works, „je nach ChatGPT-Tarif und Land“ / "depending on your ChatGPT plan and country" (Claude: „je nach Claude- oder ChatGPT-Tarif und Land“). Never „offiziell“ / "official", "Plugin" or "App" as a name for Snacklist, „Lieblings-“ / "favorite", „kompatibel mit“ / "works with", "partner", "powered by", an OpenAI or Anthropic logo or badge, or a brand on the Premium screen, a paywall, a benefit line or in a store text. This is a legal rule (BN-1, Legal Review 2026-12-15). An automatic check refuses these names everywhere else.
- Alexa as „sie“ / "she". Name the skill „Snacklist-Skill für Amazon Alexa“ / "Snacklist skill for Amazon Alexa". This is a legal rule too.
- Anything the sections below mark as not announced or not switched on yet (Premium, Siri phrases that name the item until 1.0.2 is live, the Home Screen widget, connections only for Premium).

# Getting started

## snacklist.app website and waitlist

**What it does.** The launch page starts with „Öl alle? Gleich auf die Liste.“ / “Last drop? Add it now.” Someone at home can add the missing ingredient as soon as they notice it. The person shopping sees the change on their shared list.

**How to try it.**
1. Open `/de` or `/en`. On compact screens the menu contains the guides, changelog, browser app and language switcher.
2. Tap „Liste testen“ / “Try the shared list”. Choose „Olivenöl“ / “Olive oil” on Mia’s side and look at Sam’s list. Change the quantity, edit the item or check it off. „Rückgängig“ / “Undo” puts it back. „Beispiel neu starten“ / “Restart demo” resets the example.
3. At „Wo kauft ihr zuerst ein?“ / “Which stop comes first?”, pick „Wochenmarkt“, „Bäckerei“, „Supermarkt“ or „Drogerie“ / “Farmers’ market”, “Bakery”, “Supermarket” or “Drugstore”. That store moves to the top of the route.
4. Choose „App laden“ / “Get the app”. The store badges lead to the listings. „Web-App“ / “Web app” opens app.snacklist.app. Wide screens also show one QR code for snacklist.app/app, which sends Apple mobile devices to the App Store, Android to Google Play and other browsers to the web app. „Aktuelle App ansehen“ / “See the current app” opens a screenshot.

**What the examples show.** Mia and Sam are fictional. The interactive list runs in the visitor’s browser. The four captioned Market recordings show adding honey and ticking it off, Anna and Jonas sharing an oat milk update, dictating milk, eggs and butter, and a connected assistant adding five ingredients for Grandma’s lasagna, then checking off the tomatoes at the shopper’s request. The assistant conversation is illustrated and the list updates come from real local MCP calls with a Premium test account.

**Assistant setup.** The help pages lead with „Anleitung kopieren“ / “Copy setup instructions”. Paste the message into the AI app. If that fails, open „Klappt nicht? Manuell einrichten“ / “Didn’t work? Set up manually” in Snacklist. The browser page at mcp.snacklist.app also offers the public server address. The shopper needs Snacklist Premium, an assistant that supports MCP, sign-in and permission review. Opening the page does not connect an account.

**When Premium ends.** People can keep using and sharing their lists. Siri and Alexa stay free. AI connections and access keys stay saved. Access for AI assistants and the API resumes with Premium.

**Invitations.** Snacklist is available directly. An invitation from a shopper shares one list. The old beta waitlist is closed. Old confirmation links take visitors to downloads and the unsubscribe link still lets them delete a sign-up.

**Never claim.**
- That typing in the example creates an account, changes a real list or sends an item to someone else.
- That the interactive example is footage of the released app or that the app icon has changed based on the website.
- That the example learns a store layout or that Snacklist itself provides a meal planner.
- That a visitor can still sign up for the beta, reserve a place or receive an invitation by a particular date.

**Campaign links.** On `/de` and `/en`, both sets of download badges can pass the source, campaign and post slot to the chosen store for organic X and LinkedIn posts. The website counts no visits or clicks. Without JavaScript the badges open the same listings without tags.

**Last verified.** 1 January 2027 at `a2925e26` for campaign links. Site tests covered both languages and mobile redirects. Chromium checked both pages with and without JavaScript.

**Earlier checks.** 28 December 2026 against Market `7ea93171` in the local production build. Checked the list demo, support and setup guide in both languages and both appearances through 200% text. All eight optional list stills match the Flutter export. Publish the website once Market is public.

## Reporting illegal content on snacklist.app

> **Market.** In the app, a shopper can cover sensitive details before sending a report and keep the number from the receipt. On an independent list the form talks about the list, not a household. [Check the flow](report-content.md). Last verified in Flutter tests on 23 December 2026.

**What it does.** snacklist.app has a form for reporting content in Snacklist that someone believes is illegal, for example an item, a list, a list name or a photo. The form at snacklist.app/inhalte-melden (EN: snacklist.app/en/report) is linked as „Inhalte melden“ (EN: "Report content") in the footer of every page of the site and from the Impressum. No account is needed. The form asks what it is about (six kinds, such as „Beleidigung, Bedrohung oder Hetze“ / "Insults, threats or hate"), where the content is, why it is illegal (at least 20 characters), and, recommended but optional, a name and e-mail address; a box confirms the report is made in good faith. After „Meldung senden“ (EN: "Send report") the page shows a number such as M-7K3Q-9XWD; with an e-mail address a confirmation mail follows. A person, Peter, reads and decides every report, with no automated decision. Reports about child sexual abuse material can be sent without a name or address. Below the form the same page states Snacklist's rules for content and how reports are handled.

**How to get there.**
1. Any page on snacklist.app, footer „Inhalte melden“ (EN: "Report content").
2. Identify the list and item. Include an invite code if available. Fill in the form, tick the good-faith box, „Meldung senden“ (EN: "Send report").

**In the app.** More's „Feedback & Ideen“ row (EN: "Feedback & ideas") gets a second line „Auch: Inhalte melden“ (EN: "Also: report content"), and that page has „Inhalt melden“ (EN: "Report content") right under „An Snacklist Support schreiben“, with the line „Nur wir lesen die Meldung, niemand auf deiner Liste.“ (EN: "Only we read the report, nobody on your list.") under it. It opens the same form as the site, with the same legal texts as the site, but „Wo ist der Inhalt?“ (EN: "Where is the content?") is picked from items, lists and list names, or „Woanders“ (EN: "Somewhere else", right under the search) with the user's own words. Name and e-mail come filled in from the account (the name only when the account came with one, such as from Google) and can be changed. For „Darstellung sexuellen Kindesmissbrauchs“ (EN: "Child sexual abuse material") they are hidden and empty; „Namen und E-Mail-Adresse angeben“ (EN: "Add my name and e-mail address") shows them empty. „Screenshot anhängen (optional)“ (EN: "Attach screenshot (optional)") adds a picture of the screen before More, never on its own, with „Verdecken“ (EN: "Cover") picked first to black out what has nothing to do with the report; not for child sexual abuse material, where the screenshot row is gone and an attached one is dropped. After „Meldung senden“ the app shows „Meldung gesendet“ (EN: "Report sent") with the number and „Nummer kopieren“ (EN: "Copy number"). If the phone or browser refuses to copy, the number stays on screen. Tap the button again to retry. Last verified on 21 December 2026 at local commit `fc0e2722` in the release settings and a Flutter test with a simulated clipboard.

**Never claim.**
- That a failed copy means the report failed. The number belongs to an already submitted report.
- That a report shows up under „Deine Notizen“ or that the app shows its status: the status comes by e-mail only.
- That reports are decided by AI, by a bot or automatically, or that other list members see a report.
- A response time beyond the page's own: the same day for a threat to life or safety and for child sexual abuse material, usually within 7 days for everything else.
- That Snacklist offers an internal complaint procedure or out-of-court dispute settlement under the DSA: it offers a second look on reply.

**Last verified.** 28 December 2026 against `7ea93171`. Both website forms match the app’s list-based introduction, including at 200% text. No report was sent. Earlier, 29 November 2026, code version 1c480ef6, in a test build of the web app (German): the in-app report form and a report sent with a covered screenshot. Earlier: 28 November 2026, code version 15145842, in a test build of the web app (German): the in-app report form, its errors, a report sent with a covered screenshot and its number. Earlier: 27 November 2026, code version 72516831, in a test build of the web app (German): the in-app entry, a report with a covered screenshot, stored with its number. Earlier: 20 November 2026, code version f9a73c1c: the form's pages in both languages on a local copy of the site, and the in-app entry in a test build of the web app (German and English, the line „Nur wir lesen die Meldung, niemand auf deiner Liste.“, a screenshot covered and a report stored). Earlier: 19 November 2026, code version af0287cf: the same pages, and the in-app entry in a test build of the web app (German and English, a screenshot covered and a report stored). Earlier: 16 November 2026, code version 6b8f7392, on a local copy of the site with the local database (both languages, a sent report and its confirmation mail). The in-app entry: 17 November 2026, before it reached the main code, in a test build of the web app (German and English, a screenshot covered and stored); the legal review's conditions of 18 November in automatic tests on 18 November 2026.

## Sign-up and sign-in

**Internal Market first list preview.** A new shopper can begin a private list, then sign up to use it on other devices. Back takes them to the draft. Existing shoppers can go straight to sign-in. The sign-in methods depend on the platform. Last verified on 20 December 2026 at local commit `3040b025`.

**What it does.** Someone new to Snacklist starts with „Los geht's“ (EN: "Get started") on the first screen and creates the account at the end of the guided start (see „Getting started“). A returning user taps „Ich habe schon ein Konto“ (EN: "I already have an account") and signs in with Google or Apple, or with email: email and password („Anmelden“, EN: "Sign in"), or a sign-in link by email opened on the same device. That screen has no „Registrieren“ (EN: "Sign up"): a new password account is „Registrieren“ at the end of the guided start. Google and Apple come first; email is one more button below them, „Weiter mit E-Mail“ (EN: "Continue with email"). The keyboard opens only when the user taps a field. Someone who opens an invite link is asked first whether they have an account: „Konto erstellen“ (EN: "Create account") or „Anmelden“ (EN: "Sign in"). After the first sign-in on a device come the usage-data question and, for a new account, „Wie sollen wir dich nennen?“ (see „Your name“). Below the sign-in, „Neu bei Snacklist? Los geht's“ (EN: "New to Snacklist? Get started") leads back to the guided start; it is on every login screen except one opened from an invite link, where the invite question asks instead. Signing out is in the More tab and ends on the first screen, with „Los geht's“ and „Ich habe schon ein Konto“, as when the app opens signed out. The first screen and the login screen link the imprint and the privacy policy. Right after deleting the account, the login screen confirms „Dein Konto wurde gelöscht.“ (EN: "Your account was deleted.").

**How to get there.**
1. Open Snacklist while signed out: the first screen shows the Snacklist logo, „Eure Einkaufsliste. Live auf jedem Handy.“ (EN: "Your shopping list. Live on every phone."), „Los geht's“ and „Ich habe schon ein Konto“.
2. To sign in, tap „Ich habe schon ein Konto“ (EN: "I already have an account"). The login screen opens on the Snacklist logo and name and has no title. A link to a screen of the app opens the login screen directly. An invite link opens the login screen in the phone apps; in a browser it first shows a short page with „Im Browser beitreten“ (EN: "Join in the browser"), which leads there.
3. With an invite link, a question comes first: „Du bist zu dieser Liste eingeladen“ (EN: "You’re invited to this list"), „Hast du schon ein Snacklist-Konto?“ (EN: "Do you already have a Snacklist account?"), with „Konto erstellen“ (EN: "Create account", then only „Registrieren“) and „Anmelden“ (EN: "Sign in", then only „Anmelden“). The screen then says „Einladung gemerkt. Melde dich an, dann trittst du bei.“ (EN: "Invite saved. Sign in to join.").
4. Tap „Mit Google anmelden“ / „Mit Apple anmelden“ (EN: "Sign in with Google" / "Sign in with Apple").
5. Or tap „Weiter mit E-Mail“ (EN: "Continue with email"), enter email and password, then tap „Anmelden“ (EN: "Sign in"). A new account uses „Registrieren“ (EN: "Sign up") on „Konto erstellen“ in the guided start, not here.
6. Or, after „Weiter mit E-Mail“, enter only the email and tap „Anmeldelink per E-Mail senden“ (EN: "Email me a sign-in link"), then open the link from the email on the same device.
7. To sign out: tab „Mehr“ (EN: "More"), then „Abmelden“ (EN: "Sign out"). The first screen opens; „Ich habe schon ein Konto“ leads to the login screen again. Signing back in without following a link opens your shopping list.

**Never claim.**
- A code that users type in from an email: the app has no such field. Sign-in emails carry a link.
- "8-digit code" for sign-in. Sign-in emails contain a link, not a code. The only 8-character code in Snacklist is the list invite code (letters and digits).
- That the sign-in emails are always German or always English: they come in the language the app shows (German, or English for an English app), for example „Dein Anmeldelink für Snacklist“ / "Your Snacklist sign-in link". That they look like plain text emails: since 24 November 2026 they come from „Snacklist“ in the Snacklist design.
- Passkeys, phone-number sign-in or other providers than Google and Apple.
- That Snacklist offers to save the password in the browser or on the phone: it hands the login to them after a sign-in, but nobody has seen a save offer yet.
- That users need an email and password account: Google or Apple is enough.
- A "Forgot password" button or password reset in the app: there is none. Someone who forgot the password uses „Anmeldelink per E-Mail senden“ (EN: "Email me a sign-in link").
- That signing out shows the login screen: since 27 November 2026 it shows the first screen.
- A button to paste an invite on the first screen or the login screen: there is none any more. An invite comes as a link, or as a code typed in the guided start.

**Last verified.** On 1 January 2027, Flutter widget tests on the fix based on da34beb9 covered signing back in from More and following a new link after sign-out.

16 December 2026, code version 657bd961, widget tests and screenshots (German and English): „Konto erstellen“ offers only „Registrieren“, and the login screen offers only „Anmelden“. The web app was not driven (no local database on this machine). Earlier: 29 November 2026, code version 1c480ef6, in the web app (German and English): the start screen, „Ich habe schon ein Konto“ and „Neu bei Snacklist? Los geht's“ back and forth, and the sign-in page. Earlier: 28 November 2026, code version 15145842, in the web app (German and English): „Abmelden“ opens the start screen, „Ich habe schon ein Konto“ and „Neu bei Snacklist? Los geht's“ lead back and forth, and a link opened signed out waits on the sign-in page with that button. Earlier: 27 November 2026, in a test version before it reached the main code, on top of code version 6fb941fa4, in the web app (German and English): signing out from „Mehr“ ends on the first screen with the imprint and privacy links; „Ich habe schon ein Konto“ opens the login screen with „Neu bei Snacklist? Los geht's“; a link opened signed out shows the same login screen. 27 November 2026, code version 72516831, in the web app (German and English): signing up with e-mail at the end of the guided start, and signing in with e-mail and password. Earlier: 26 November 2026, code version 82694bf1e, in the web app (German), a change and its review before it reached the main code: an invite link that can't be joined (20 households) says why once and does not open again at the next start; a declined request and a server error only in widget tests (a server error keeps the link for a retry). 26 November 2026, code version e6697500, in the web app (German and English): signing up with e-mail at the end of the guided start, and signing in with e-mail and password. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): signing up with an e-mail address in the guided start and signing in with the password. The sign-in mails' look on the hosted service is as recorded on 24 November 2026 (not checked here). Earlier: 24 November 2026, code version 8290425e, in the web app (German): signing up with an e-mail address and signing in with the password. Earlier: 23 November 2026, code version d023441d, in the web app (German): signing up with email, signing out (back to the login screen), and a link opened while signed out going to the login first. 22 November 2026, in the web app before it reached the main code: the first screen's „Ich habe schon ein Konto“ (EN "I already have an account") and the invite sign-in line, in the web app (German and English), by a reviewer's drive. 19 November 2026, code version af0287cf, in the web app (German): the invite's question „Konto erstellen“ or „Anmelden“ and the sign-up after it. The login screen without „Einladung einfügen“ checked in the code. 18 November 2026, code version 0ca5dcc9: the rest.

## Usage-data question (analytics consent)

**Internal OB-R2 pilot (off).** After closing Premium, check that Accept and Decline are equally prominent. Decline still opens the list after the optional reminder. Only Accept permits the household and input method codes. Ordinary usage consent is separate. Withdraw on the guest list, signed-out Start or More → Usage data. Try offline, restart with the pilot off and reconnect. Only deletion retries. In staging verify guest and linked erasure, account deletion from another device and 12-month expiry before rollout. Last verified in Flutter tests on 2 January 2027 against `5b3b8ce8` with app tree `b3cdb3d59511`.

**Layered consent.** The question links directly to §9 in the selected language during guided setup, after sign-in and when turning on usage data in More. The 2027-01-01 notice explains the optional fixed-list answer or skip, the one-time Android campaign read after permission and how these relate to purchases and subscriptions. Earlier yes answers require a new decision. Refusals stay off. Last verified on 2027-01-01 at local commit `6adb38a1` with Flutter tests and the site build. Collection by the two new sources is outside this verification.

> **Market.** The privacy link works with a keyboard. Visiting it does not opt anyone in. [Check the flow](privacy-consent.md). Last verified in Flutter tests on 21 December 2026 at local commit `653fd981`.

**Market.** In More → Usage data, tapping the switch when it is off opens a separate question in your colours. Choose “Don't allow” and the switch stays off. Only “Allow” turns it on. Last verified on 21 December 2026 at local commit `fc0e2722` in Flutter consent tests.

**Internal Market first list preview.** Both answers on a new device let the shopper go on to the first list. Only choosing Allow enables usage data. The question and privacy link stay available at larger text sizes. Last verified on 20 December 2026 at local commit `3040b025`.

**Android.** If you agree to usage data and sign in, Snacklist checks once whether you installed it from one of our posts on Google Play. It sends only that post’s four campaign details with the usual analytics ID. It discards the rest of the referrer. Last verified on 1 January 2027 with Flutter tests on local changes to `7ca3a3cb` using simulated Play and PostHog channels.

> **Web consent.** The web app sends allowed events individually. When you turn usage data off, the app has no batch waiting to send later.
>
> **Last verified.** 19 December 2026, code version 75bcb783, browser consent and opt-out test.

**What it does.** Snacklist asks per device whether it may collect usage data. Someone new meets the question as the first step after „Los geht's“, before any account; someone who signs in without the guided start meets it right after the first sign-in. A no sends no usage data and no error reports to our analytics service (PostHog), and Snacklist keeps no analytics ID on the device. Snacklist only notes the no with the account, so Siri and Alexa send no usage data for that person either. Without a yes the app still asks PostHog which features are switched on: the same question for every device without a yes, carrying only the platform (iPhone, Android, web) and the app version, so a feature switched on for everyone reaches them too. A feature that is switched on only from a certain app version on reaches only people who said yes, because only they send the exact app build. People in a test group of ours (set by us, not by the user) also send that group with this question. The app keeps the user's test groups on the device until they sign out. PostHog also sees the device's IP address, and in the web app the browser identifier (browser, operating system, versions), and keeps them in technical logs to answer, to protect its service and to find errors; PostHog publishes no period for these logs (privacy policy §9). A yes sends pseudonymous usage data (for example about items, lists and setup, which tips you see and how you use Siri, connected apps and AI assistants via MCP, and API keys) and error reports to the analytics service, on servers in the EU. Ordinary usage events start at sign-in. After sign-in the account id (the same one used for a purchase, not an e-mail address) is the analytics id, and the account stores only two yes-or-no values: whether the installation is internal and whether it is a Play test. The privacy policy also names app opened, the paywall, a purchase started or failed, a list joined, a list shared and an assistant connected. Signing in links the usage data of every device on which you agreed, and where applicable earlier usage data of this installation, to the same account. Only after you agree, the device checks for an emulator, TestFlight or Firebase Test Lab, and our database checks whether the e-mail address is shaped like a Google Play test account (letters, a dot, five digits, @gmail.com). If that is true for one member, each of their lists is marked as a Play test until it is deleted, and the usage data of every member who agreed carries that mark. A purchase our servers send goes with the account ID plus the installation ID and, where available, the internal list ID. The e-mail address is never sent to PostHog. The notice allows sending the survey choice or skip before sign-in after a yes. Both answers are equally prominent, and the user can change the answer any time under More → Nutzungsdaten. Switching usage data on there asks the same question again first; only „Erlauben“ (EN: "Allow") turns it on, and „Nicht erlauben“ or closing the question leaves it off. Switching it off is one tap and deletes the analytics ID on that device. Anyone who said yes to an earlier wording of the question is asked again with the current text, and no usage data is sent until they answer; that includes people who said yes in the Hummlist app, since the text now names Snacklist, everyone who said yes before the text named these examples, and everyone who said yes before it named Siri, and everyone who said yes before it named the account id. A no stays a no.

**How to get there.**
1. On a new device, tap „Los geht's“ (EN: "Get started") on the first screen, or sign in for the first time: the question „Darf Snacklist Nutzungsdaten erfassen?“ (EN: "May Snacklist collect usage data?") appears.
2. Answer „Erlauben“ (EN: "Allow") or „Nicht erlauben“ (EN: "Don't allow").
3. To change it later: tab „Mehr“ (EN: "More"), „Nutzungsdaten“ (EN: "Usage data"), the switch „Nutzungsdaten und Fehlerberichte senden“ (EN: "Send usage data and error reports"). Turning it on shows the question; tap „Erlauben“ (EN: "Allow").

**Never claim.**
- That list contents, names or email addresses are collected: the text says they are never sent.
- That a no limits any feature: the app works the same.
- That a no means the app never contacts PostHog: it still asks which features are on, without any ID.
- That Snacklist uses advertising or sells data: nothing in the app says so.
- Quote the legal text exactly; do not paraphrase it. Point to the privacy policy for details.

**Note.** Every released app and the web app (app.snacklist.app, app.hummlist.com) ask this question (checked 2026-11-01; app.snacklist.app since 2026-11-10).

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German): the question as the guided start's step, asked again from Mehr › Nutzungsdaten, and „Nicht erlauben“ keeping it off. Earlier: 28 November 2026, code version 15145842, in the web app (German and English): the question after the first sign-in on a new device and as the guided start's first step, answered „Nicht erlauben“. Earlier: 27 November 2026, code version 72516831, in the web app (German): the question as the guided start's first step, and Mehr › Nutzungsdaten asking it again before the switch goes on. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): the question in the guided start and after the first sign-in. Earlier: 24 November 2026, code version 8290425e, in the web app (German): the question after the first sign-in, answered „Nein“. Earlier: 23 November 2026, code version d023441d, in the web app (German): the question as the guided start's first step. 22 November 2026, code version 746d8d09, in the web app (German): a member put in a test group sends that group with the feature question after a yes; read in the code: a feature switched on only from a certain version on needs a yes. 20 November 2026, code version f9a73c1c, in the web app (German and English): the switch under Nutzungsdaten asks the question before it turns on; „Nicht erlauben“ or closing it leaves it off; „Erlauben“ turns it on; off is one tap with no question. 18 November 2026, code version 0ca5dcc9, in the web app (German): the question in the guided start and the stored answer. 17 November 2026, code version eefa6324, in the web app (German and English): the guided start's question with the 2026-11-18 text. The feature question without a yes: 15 November 2026, code version b0d496cf, in the web app (German): one question before any answer and one after „Nicht erlauben“, both under the shared id, and after the no only the answer, its text version and the feature values kept, no installation id; switching off after a yes asks again under the shared id (the e2e on CI).

## Getting started

**Internal OB-R2 pilot (off).** Choose Get started. Type or paste groceries and check that Continue stays above the keyboard. You can also continue with the field empty. Try all three household options, including Just me. Share a live list, preview plain text, join with a code or decide later. After setup, leave Premium, decline answer use and skip the optional reminder. Add and check an item, then restart. Text sharing needs no sign-in. Live sharing, joining, a second device and purchasing offer account creation or sign-in. Import creates a private list and retries with the original IDs. Last verified in Flutter tests on 2 January 2027 against `010e6de3`.

**Unreleased · paid-live-sharing (off).** Check the first-trip invitation detail and saved-list reminder in German and English. Keep the free wording for older accounts and during pending or failed reads. Only accounts created at or after switch-on see the Premium requirement for inviting. Saving a private list and joining remain free. Last verified in Flutter tests on 2 January 2027 against `f1483270`.

Choose **Get started**, then **New list** or **Join with a code**. On a
signed-in account without lists the welcome screen offers the same choices.
Every list starts private. Give it a name of up to 60 characters and choose
stores if useful. Share later from the list menu. When joining, review the
list and confirm. If approval is required, you can start a private list
while waiting.

**Internal pilot.** With `onboarding-heard-about` enabled and a yes to the current usage data notice,
continue with a private list. Choose where you first heard about Snacklist or
tap **Skip**. Go back from account creation and continue again. The question
appears only once per draft. Joining by code or link bypasses it.
An earlier yes requires a new decision. Withdrawing consent closes the question
without sending an answer or Skip. A signed-out install previously linked to
an account bypasses the question.
Verified in Flutter tests on 1 January 2027 against `eb398134` with HA2 changes.

Items you enter before signing in go on a new private list, even if your
account already shares a list. If several updates arrive during sign-up,
setup waits for the latest one and opens your list. Each item appears once.

Last verified on 29 December 2026 at local commit `edd81fbf` in Flutter tests and Chromium with a local test account.

## Sharing a list

**Unreleased · paid-live-sharing (off).** Accounts created before switch-on can create shared lists and invite for free, even on their first share. The same controls remain visible while the switch is off, pending or unreadable, or the cutoff is missing. For accounts created at or after switch-on, check that Invite refreshes account Premium and shows new invitation controls only with Premium. A paid admin can invite without the owner having Premium. Joining, editing, using outstanding invitations and withdrawing them remain available after a lapse. Last verified in Flutter tests on 2 January 2027 against `f1483270`.

Open the list picker, manage one list and choose „Einladen“ / “Invite”. An owner
or admin can send one person a seven-day invitation as a link, code or QR.
All three forms represent the same invitation. Share one list at a time.
Joining a list gives no access to anyone’s other lists. To share another
list with the same person, invite them to that list separately.
A shopper can also invite someone they already shop with on another list.
An existing group link can be revoked. New invitations are single-use.

Check approval, cancellation, revocation and leaving on two accounts. Remove
access with the guest offline and confirm a reconnect clears the revoked
list without affecting private lists. The last member must confirm deletion.
The shopper chooses a capture destination separately from the open list.

Last verified on 27 December 2026 in local Flutter tests based on `33d0999d` with the list-only changes.

## Your name

**List access.** The app explains that people you share lists with and anyone with your invitation link or code can see your name. In the Market preview an unsuccessful save keeps your edit for another try. Last verified on 21 December 2026 at local commit `fc0e2722` in the setup text and Flutter editor tests.

**Name lookup during sign-in.** The display name step keeps its existing rules. A newly issued sign-in can briefly be ahead of the service clock. The name lookup then tries once more. A continuing failure still offers Try again. Last verified on 20 December 2026 at local commit `3040b025`.

**What it does.** Right after signing in (and the usage-data question), the app asks „Wie sollen wir dich nennen?“ (EN: "What should we call you?"): „Alle, mit denen du Listen teilst, sehen diesen Namen. Das gilt auch für alle mit deinem Einladungslink oder Code. Du kannst ihn später ändern.“ (EN: "People you share lists with can see this name. So can anyone with your invite link or code. You can change it later."; the sheet under „Mehr“ › „Konto“ › „Dein Name“ says the same without the last sentence). Someone who signed in with Google or Apple finds their name already in the field and taps „Ja, das bin ich“ (EN: "Yes, that's me"). Someone who signed up with an e-mail address types a name; „Weiter“ (EN: "Continue") stays off until there is one, up to 80 characters, emoji welcome. Someone who signed in with the wrong account taps „Abmelden“ (EN: "Sign out") at the top instead. People already on a list whose name is still the first part of their e-mail address are asked once, with „Jetzt nicht“ (EN: "Not now"). The name can be changed any time under „Mehr“ › „Konto“ › „Dein Name“ (EN: "More" › "Account" › "Your name"); the row says „Namen eintragen“ (EN: "Add your name") while there is none. One name for all lists. A name someone chose is never replaced by their Google or Apple name later.

**How to get there.**
1. Sign up or sign in: the question comes after the usage-data question.
2. Later: „Mehr“ › „Konto“ › „Dein Name“.

**Never claim.**
- That others see a new name instantly or get told about it: they see it the next time their member list or list loads, without a notice.
- A different name per list: it is one name everywhere.
- That the public list invite page shows the full name: people with the link see the first name only, before they join (the app's sentence says the people you invite see this name).

**Unverified.** The real Google and Apple sign-in sheets (the web app on the local test stack uses a name stored the way Google stores it); the iPhone and Android apps (driven in the web app only).

**Last verified.** 29 November 2026, code version 87c80432, in the web app (German): the name step with its new sentence for a new account, for a joiner and for a member still named by their e-mail, and changing the name under Konto. Earlier: 28 November 2026, before it reached the main code (widget tests and goldens; not yet driven in the web build): the new sentence on the name step and in the name sheet. Earlier: 28 November 2026, code version 15145842, in the web app (German): the name step for a new account, for a joiner and for a member still named by their e-mail. Earlier: 27 November 2026, code version 72516831, in the web app (German): the name step for a new account and from an invite, „Jetzt nicht“, and Mehr › Konto › „Dein Name“. Earlier: 26 November 2026, code version e6697500, in the web app (German): the name step after a new sign-up, a name taken from the sign-in, a joiner's name step, and changing the name under Konto. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): the name step after an e-mail sign-up, a joiner's name step and Konto › „Dein Name“. Earlier: 24 November 2026, code version 8290425e, in the web app (German): the name step after an e-mail sign-up, the prefilled name, a joiner's name step and „Jetzt nicht“. Earlier: 23 November 2026, code version d023441d, in the web app (German): the name step after sign-up, for a joiner, and „Jetzt nicht“. 19 November 2026, code version af0287cf, in the web app (German): a new e-mail account, a joiner from an invite link who lands on the list without a further tap, and a member asked once. 18 November 2026, code version b2471b29, in the web app (German, light; English, dark; text at 200 % under Konto): a new e-mail account, one that signs out from the question, a Google-style name, a joiner from an invite link, and a member asked once with „Jetzt nicht“ who then changed the name under Konto.

## Lists and claims

Use the list title to switch between private and shared lists, create a
list or join one. Drag lists in the picker to change your own list order.
Each list has a separate menu for members, sharing,
renaming and leaving. A change to the open list does not redirect Siri,
Alexa or assistant input. After removal of the default, choose another
destination before adding by voice.

Open an active item on a shared list and claim it with an optional quantity.
Check the other member sees the claim. Withdraw it or check off the item and
confirm the claim clears. Verify that a second private list stays separate
across a reload.

Verified on 28 December 2026 at `6268578e` with two German web sessions. Noah saw Mia claim Nudeln and withdraw the claim without reloading.

Previously verified on 27 December 2026 in local Flutter tests based on `33d0999d` with the list-only changes.

## Links into the app

**Market.** The signed-in mobile web prompt says “Open in app” or „In App öffnen“. Installation and link handling still depend on the phone. Last verified in Flutter tests on 20 December 2026 at local commit `b0a1a1ce`.

> **List access.** An invite for one list previews its name and asks you to join. „Liste beitreten“ / “Join list” adds only that list. Your other lists stay with you. Never promise that a forwarded link can only be used by the intended person.
>
> **Earlier verification.** 19 December 2026, code version 74f0b85f, join screens, local web flow and invite RPC tests.

**What it does.** In the web app at app.snacklist.app (app.hummlist.com shows the same app) and in the test apps from 6 Nov on (see the Never-claims below), a link opens that screen of Snacklist: in the iPhone or Android app when it is installed, otherwise in the browser. A link can open the list, the add field, one store's part of the list, the More tab and its pages (for example „Einstellungen“ / "Settings"), or an invite. In a browser an invite link (`app.snacklist.app/join/<code>`) shows a short page about the invite with „Im Browser beitreten“ (EN: "Join in the browser"), which opens the web app's join screen. Someone who is signed out signs in first and then lands on the linked screen. Someone without a list signs up and gives their name. Once the guided start is under way, a link to the list or Mehr does not open those screens: the setup finishes first, including the invite step, and on the iPhone and Android apps the Premium page once at the end, and then the linked screen opens. An invite link still joins.

**Links to use.**
- The list: `https://app.snacklist.app/list`
- Add something: `https://app.snacklist.app/add` (opens the add field, ready to type)
- Manage members and invitations from the list menu. Older links to `/more/invites` and `/more/household` redirect to the list.
- Settings (theme, language): `https://app.snacklist.app/more/settings`
- The More tab: `https://app.snacklist.app/more`
- All tips: `https://app.snacklist.app/more/tips`
- A store's part of the list: `https://app.snacklist.app/stores/<id>`. The id belongs to one list, so this link only works for its members; don't put it in emails to everyone.
- Join with a code: `https://app.snacklist.app/join` (the field for the invite code)
- Your stores (Liste → Anpassen): `https://app.snacklist.app/edit`
- A guide: `https://snacklist.app/de/anleitungen/<slug>` or `https://snacklist.app/en/guides/<slug>`, and all guides: `https://snacklist.app/de/anleitungen`, `https://snacklist.app/en/guides`

**Guides in the app.** With a Snacklist app installed from a store version built after 26 November 2026, a guide link on snacklist.app opens the guide in the app, in the guide's own language: the same text as the web page, without the site around it. Nobody has to sign in to read it. ✕ closes it and opens the app as usual. Links in a guide to another guide stay in the app; links to anything else (privacy policy, Amazon, claude.ai) open the browser. Without the app the link stays a web page. On a phone where the link opened in the browser anyway, the invite page shows „In der App öffnen“ / "Open in the app", except for an invite that no longer works or is full. The guide pages show it only once the app is in the stores (not yet).

**Never claim.**
- That these links (other than invite links) open the phone apps for everyone. Only the test apps from 6 Nov on (TestFlight, Google Play internal testing) have them, and that they open the app is not yet checked on a phone. The store apps get them with the first public release. Invite links already work everywhere and open the apps.
- That app.snacklist.app links open an installed app for sure. The Snacklist test apps (from 10 Nov) are set up for both app.snacklist.app and app.hummlist.com, and both websites are set up to hand these links to the apps, but nobody has checked on a phone yet that a tap opens the app. The older Hummlist test apps open only app.hummlist.com links.
- Links that fill in an item ("add Milch") or tick something off: a link only opens a screen.
- A link to „Verlauf“ (EN: "History") or to a shopping trip: both are switched off for everyone, and such links open the list.
- That a guide link opens the app today: only store versions built after 26 November 2026 have it (and only once snacklist.app serves its association files); older apps leave guide links in the browser. Other pages of snacklist.app (start page, privacy, support, changelog) never open the app.
- That the app shows every guide offline: it loads the guide each time it opens one.
- That a link keeps working after the app was closed during sign-in on the phone: it then opens the list.
- That a new user who opens a link skips the invite step: the guided start, including that step, finishes before the list opens. A link does not open Mehr or the list in the middle.

**Last verified.** 16 December 2026, in the app's automatic tests (German): a confirmation link and „Open in the app“ while setup is unfinished return to the next step, never the list or Mehr. Earlier: 29 November 2026, code version 1c480ef6, in the web app (German): /add opens the add sheet, /more/invites its page, unknown paths the list, and /more/invites signed out the sign-in. Earlier: 28 November 2026, code version 15145842, in the web app (German): /add, /more/invites and /more/notifications open their page. Earlier: 27 November 2026, code version 72516831, in the web app (German): /add, /more/invites, /more/notifications (opens Mehr), unknown paths and /history (open the list), and the sign-in first when signed out. Earlier: „In der App öffnen“ on a dead invite and on the guide pages: 26 November 2026, from the code and its tests. Guides in the app and the links to `/join`, `/edit`: 26 November 2026, from the code and its tests (before it reached the main code), not driven on a phone. Earlier: 24 November 2026, code version 8290425e, in the web app (German): an invite link and `/more/join` opening the join screen. Earlier: 23 November 2026, code version d023441d, in the web app (German): a „Verlauf“ link opening the list, and an invites link while signed out going to the login first. 19 November 2026, code version af0287cf, in the web app (German): „Feedback & Ideen“, the household page, the invites page and the settings by link. Earlier: 16 November 2026, code version c2183ca6, in the web app (German).

# The list

## Quick add

**Last verified on 28 December 2026 at local commit `ebec3de3` in Flutter tests.** Market is the only app design in this branch. No design flags are required.
> **Market.** After changing the quantity, a shopper can tap the field once and enter the next item. The next suggestion appears even on a slow screen update. Checked on 26 December 2026 against `82fbe761` with the pilot changes (app tree `561694f23cda`).

With reduced motion or animations disabled, the line through an item appears at once. The shopper can still see what they checked off before the item leaves the list.

**Last verified for check-off motion.** 21 December 2026 on `9be289f9` in Flutter tests.

The list scrolls behind the [Quick Add field](quick-add.md) and tabs. You can scroll the last item fully above the field. Last verified in Flutter tests on 1 January 2027 against `4dd1e5a9` with the floating bar fix (list screen blob `9429411f`).

> **Market.** Keyboard focus stays in view above the pinned item field as a shopper moves through the list. [Check the flow](quick-add.md). Last verified in Flutter tests on 21 December 2026 at local commit `653fd981`.

**Internal artwork check.** Look for separate pictures for chicken thighs and drumsticks, or fresh and frozen strawberries. “Garden fork”, “Dog chew” and „Schlosserhammer“ also have their own drawings. The app avoids guessing between “Frozen corn or peas”. Last verified on 21 December 2026 at local commit `fc0e2722` in Flutter product matching tests.

**Market.** Common items get individual drawings while you type and on the list. The name stays visible even when the item has no matching picture. Keep the 99.9% target out of published claims. For videos, check every product in the [illustration library](../../../../design/studio/products/README.md). Last verified on 21 December 2026 at local commit `2bbb8544` in Flutter.

**Market.** When a shopper creates a store in item details, adding an app shortcut is optional. Last verified on 21 December 2026 at `aff33fe8`.

**Internal Market first list preview.** On a fresh signed-in list one tap on a suggested staple adds it. Quantity, store and notes are available right away. The keyboard can stay closed. Before sign-up the same staples belong to a local draft. Last verified on 20 December 2026 at local commit `3040b025`.

**Market.** If you check off an existing item inside Suggestions, you can undo it above the keyboard and keep the next words you’ve typed. This is different from adding a new item. Last verified in Flutter tests on 20 December 2026 at local commit `b0a1a1ce`.

**Quick Add in Market.** Tapping a suggestion adds the item. The themed list reveals the new unchecked row and keeps adjustments above the input. After changing the quantity, tap the field once to enter the next name. Saved matches stay inside Suggestions. The name edits and the box checks off. Keep the public guidance below until rollout. Last verified in Flutter and WebKit tests on 20 December 2026, local commit `b1af26e0`.

**Large text in the draft.** On smaller screens with enlarged text, the prompt can shorten to „Artikel“ (EN “Item”). Screen readers still announce the full question. Last verified on 21 December 2026 at `220990dd`.

**What it does.** The field floating at the bottom of the list, „Was brauchst du?“ (EN: "What do you need?"), is how items get onto the list. As soon as you type or tap it, a sheet opens with suggestions: what you typed, things you bought before, other packs, kinds, sizes and brands, and words from a built-in catalogue in the app's language (German or English: "mil" offers „Milch“ in German, "Milk" and "Oat milk" in English); they also find what you meant despite a small typo ("Hafermlch" offers Hafermilch). The suggestions come with each letter and stay put while you type: the phone makes them itself, also without a connection. A new grocery never assigned to a store on this list goes to the store used most for that kind of item. Enter takes the first suggestion, a tap takes any. Snacklist reads amounts out of what you type, in front or behind, as digits or words, German or English, also without a connection ("2 l Milch", "6x Eier", "zwei Gurken", "Gurken zwei", "two apples", "Karotten 2", "Karotten x2"), and a number that belongs to the item is not taken as an amount ("Windeln Größe 4", "Vitamin D3", "7up", "Drei Glocken Spaghetti"); and picks the store where it knows one. It also files the item in a category, which keeps the list in order but is not shown. After an add the field is empty and ready for the next item, and a screen reader says „Kefir hinzugefügt“ (EN: "Kefir added"). There is no „Rückgängig“ (EN: "Undo") after an add: an item added by mistake is ticked off on the list. On a computer the mouse wheel or trackpad scrolls the list also with the pointer on the field or the tab bar.

**How to get there.**
1. Open Snacklist and stay on the „Liste“ (EN: "List") tab.
2. Type into „Was brauchst du?“ (EN: "What do you need?") or tap anywhere on it.
3. Press Enter for the first suggestion, or tap another row. The sheet then shrinks to one row of buttons right above the field: − and + around the amount („Menge“, EN: "Quantity"; a screen reader changes it by swiping up or down), the store („Laden: …“, EN: "Store: …") and „Eigenschaften“ (EN: "Details", a notes icon that shows the item's brand and details once set). A tap on the store opens its choices in one line you swipe sideways, „Neuer Laden“ (EN: "New store") among them; „Eigenschaften“ opens one field for details such as „Bio, 1 l“. Each change is saved right away. Everything stays in view also with very large text. There is no „Hinzugefügt“ line and no „Rückgängig“. The list stays visible. Items you added since opening the sheet have a „Neu“ (EN "New") tag. Typing the next item brings the suggestions back.
4. Close the sheet by tapping outside it, swiping down, pressing Escape or using Android’s back button. Enter in an empty field works too. To change an earlier add, close the sheet and tap its name. An outlined match can be edited directly.

**Already on the list.** If the item you type is on your list, Snacklist scrolls to it and outlines it. Tap its name to edit it, or tap the checkbox to tick it off and keep adding. „Rückgängig“ (EN "Undo") appears beside the confirmation for about four seconds. You can start typing the next item and still undo the last tick without losing the text. If two rows have the same name, look for the quantity or details in the confirmation.

**Adding a second one.** Choose „Wie getippt“ (EN "As typed") or press Enter to add a separate row beside the existing one. To change the original amount, tap the highlighted name. If the only match is already ticked off, you can put it back on the list instead. Enter restores that item with its saved amount.

**Never claim.**
- That suggestions forgive any spelling. They forgive one wrong letter in short words and two in longer ones ("Hafermlch" finds Hafermilch) and find a word from 4 letters inside it ("milch" finds Hafermilch), online and offline alike.
- That the microphone works in the browser (it is on iOS and Android only).
- That the cursor jumps into the field on phones when the app opens (only on desktop and web).
- That Snacklist quietly adds an item twice: while you type, the item already on the list shows first (see above); only Enter or the row with the + adds a second, separate one on purpose. Two people adding the same item at the same moment end up with one.
- That a new grocery always lands in a store: only when someone on this list has put that kind of item in a store before, or the item or its brand has a store.
- That offline suggestions know what a partner added since the phone was last online: the phone suggests from what it knew at its last connection.
- That you can choose a store before adding an item: you pick it in the row of buttons right after the add. A choice there is for that item, and the list remembers it for that item's name: the next time it is added it lands in that store again. Other items are not affected.
- That you can pick or see a category when adding: categories are not shown in the app (see „Categories“).
- That an add can be undone: there is no „Rückgängig“ after an add. Tick the item off instead.
- That the list stays in view while adding, or that an item already on the list is outlined there to tick or edit, for everyone: that is only in a test version for one tester; everyone else sees the last two additions behind a dimmed sheet. Enter adds a separate item in both.

**Last verified.** 19 December 2026, local changes on `9c6d29b9`. The German web app kept the list visible, added a second item, checked off and restored the original one, and opened its editor by name. German and English layout tests also covered 200% text with the keyboard open.

## Due again

> **List access.** The list remembers usual quantities, past purchases and when an item is due again. Your own additions can move an item higher in your suggestions. Repeating it on the same day gives no extra boost. An item from a different list cannot influence these suggestions.
>
> **Earlier verification.** 19 December 2026, code version 74f0b85f, database tests for ranking two shoppers and isolating history.

**What it does.** Snacklist notices what people buy regularly on each list. When you open the add bar with nothing typed, items that are probably running out show up as „Wieder fällig“ (EN: "Due again"); one tap puts them on the list with the quantity from last time. An item shows up once it was bought on at least two different days and about its usual time between purchases has passed. Below them come the items used in the last 30 days, marked „Zuletzt verwendet“ (EN: "Recently used"), up to 10 rows in all. The sheet opens small, with three of them; the others scroll.

**How to get there.**
1. Open the „Liste“ (EN: "List") tab.
2. Tap the bar „Was brauchst du?“ (EN: "What do you need?") without typing.
3. Tap a row marked „Wieder fällig“ (EN: "Due again").

**Never claim.**
- That Snacklist sends reminders or notifications about due items; the app only shows them in the add sheet (a connected AI assistant or a script using the Snacklist API can read them too).
- That it works from a single purchase; it needs at least two purchase days.
- That it predicts quantities by season or guesses new items; it only repeats past purchases on that list.
- That an item stays due until it is bought: it drops out after about four times its usual time between purchases.

**Last verified.** 28 November 2026, code version 15145842, in the web app (German): „Wieder fällig“ rows for a household with a long history. Earlier: 27 November 2026, code version 72516831, in the web app (German): „Wieder fällig“ rows in the empty add sheet for a household with a shopping history, one added with a tap. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): eight „Wieder fällig“ rows for a household with a long shopping history. Earlier: 24 November 2026, code version 8290425e, in the web app (German): eight „Wieder fällig“ rows for a household with a long history. Earlier: 23 November 2026, code version d023441d, in the web app (German), a household with eight weeks of shopping: eight „Wieder fällig“ rows, and a tap adding the item with the row of buttons. 22 November 2026, code version 746d8d09, in the web app (German): eight „Wieder fällig“ rows on a household with a long history; an AI assistant reading the household's usual items with the due ones marked. 19 November 2026, code version af0287cf, in the web app (German): eight „Wieder fällig“ rows on a household with a long history, and a tap adding Äpfel. Earlier: 18 November 2026, code version 0ca5dcc9, in the web app (German).

## Dictation

> **List access.** The microphone adds to the open list unless you name a different one. “Add lipstick to Gifts” sends the item to Gifts and identifies that list in the confirmation. The phone keeps your current list open. A missing or ambiguous destination adds nothing.
>
> **Earlier verification.** 19 December 2026, code version 31ae44c6, dictation parsing, device queue and reconnect tests.

**What it does.** In the iPhone and Android apps, a microphone next to the add bar lets people speak what they need. Snacklist listens in the app's language, German or English, on the phone only, so the voice never goes to a server. The words appear as they are spoken, the latest always in view, and, when the person pauses, Snacklist splits the sentence into separate items ("Milch, zwei Gurken und Klopapier", in English "milk, two bananas and bread") and adds them. An amount said after the item counts too: „Gurken zwei“ adds 2 Gurken. Brand and details are read out as when typing: „Windeln Pampers Größe 3“ adds Windeln with the brand Pampers and the detail Größe 3. A product name that starts with a number stays whole, as when typing: „Drei Glocken Nudeln“ is one item, while „drei Äpfel“ adds 3 Äpfel. It then shows a short message with what it added. One sentence takes up to 30 items; with more, the first 30 are added and the message asks to say the rest again. Without a connection the sentence can't be split: it stays in the field with the add sheet open, and the message says to tap Send on the keyboard, which adds it as one entry to check.

**How to get there.**
1. Open the Snacklist app on an iPhone or Android phone, on the „Liste“ (EN: "List") tab.
2. Tap the microphone at the right of „Was brauchst du?“ (EN: "What do you need?") („Diktieren“, EN: "Dictate").
3. Say what you need. Tap the red button („Diktat beenden“, EN: "Stop dictation") to stop early.
4. The first time, allow microphone and speech recognition when the phone asks.

**Never claim.**
- That dictation works in the web app or on a computer; there is no microphone button there.
- That the voice is sent to a server or stored; recognition happens on the device.
- That it understands languages other than German and English, or a language other than the app's (an English app listens in English only).
- That it works on phones without offline speech data for that language; the app then asks to download it or to type instead (on newer Android phones it asks Android to download it).
- That a pause separates items: people say "and" (or „und“) between them.

**Unverified.** Behaviour on real devices (permission prompts, recognizer, English recognition) was read from code, not run. English splitting was run in the app with a scripted recognizer.

**Shown on snacklist.app.** The German and English videos use the real app with a scripted recognizer. „Milch, Eier und Butter“ or “Milk, eggs and butter” becomes three separate shopping items. This illustrates mobile dictation. The public web app does not offer a microphone. The landing page describes listening in the app language and the Android 13+ offline speech download.

**Last verified.** 18 November 2026, code version 0ca5dcc9: the server splitting an English and a German sentence, and no microphone in the web app. The app's English and German dictation with a scripted recognizer: 15 November 2026, in the Linux app, before it was merged. Real devices from the code. 26 November 2026, widget tests: a second tap on the microphone while it gets ready does nothing, and a tap while the last sentence is being split starts the next sentence without losing either. 27 November 2026, widget tests (German and English, compact add sheet): without a connection the sentence stays in the field, the add sheet opens on it, the message says to tap Send on the keyboard, and Send adds it.

## Ticking items, "Zuletzt verwendet" and undo

**Internal Market first list preview.** After the last item is checked, the shopper sees that there is nothing left to buy. Recently used and Undo remain available. Suggestions for starting a new list do not return just because the trip is finished. Last verified on 20 December 2026 at local commit `3040b025`.

**Market.** After a mistaken check-off, use the coloured Undo action or find the item later in Recently used. Its details come back with it. An immediate refusal puts the active row back in reach in both layouts. Last verified in Flutter tests on 20 December 2026 at local commit `b0a1a1ce`.

**What it does.** Tap the checkbox to tick an item off. A short message names the item and offers Undo. To put the item back later, open Recently used.

**How to get there.**
1. Tap the checkbox beside an item. Tap „Rückgängig“ (EN “Undo”) to reverse it.
2. Scroll to „Zuletzt verwendet“ (EN “Recently used”) at the bottom. If it is folded, tap its title to open it.
3. Tap the return arrow or the item name to put it back. It reappears in its old place. Putting an item back from here shows no message.
4. To remove an item, tick it off. Screen reader users also find „Löschen“ (EN: "Delete") among an item's actions, with „Rückgängig“ (EN: "Undo") right after.

**Never claim.**
- That every tick can be undone from the message, or that it stays: „Rückgängig“ takes back only the last tick, for a few seconds. After that, an item comes back from „Zuletzt verwendet“.
- That putting an item back from „Zuletzt verwendet“ shows a message; it does not.
- A prompt or timer when ticking off an item.
- That tapping the name checks off the item. The name opens the editor.
- That swiping or holding is required to edit or tick off an item.
- That the edit sheet deletes an item; it has no delete button. Tick the item off instead.
- That ticked items vanish after a fixed time or can be counted past 20 there.

**Unverified.** Whether ticked items are ever removed from the section by age: no cleanup job was found in the code, but it was not run. That a tick survives closing the app right after the tap is checked in the browser (reload, closed tab, a tab closed while the page is busy) and by the app's automatic tests for a phone going to the background or the app being killed; it was not tried on a phone.

**Last verified.** Flutter tests on 1 January 2027 based on `70253bec` covered startup folds. On 19 December 2026, with local changes on `9c6d29b9`, the German web app restored the same item through Undo and again through „Zuletzt verwendet“ after the message disappeared.

## Edit an item

**Internal photo study only.** Tap the picture to see a label, the name to edit and the box to check off. Pinch or double-tap to zoom. Return to fit before swiping down, or tap X. This example uses a local bottle photo. It stays below the clock on iPhone and Android. Changing the device appearance preserves the zoom. Do not promise photo uploads or sharing. Verified on 27 December 2026 at local commit `976fcaa031e1` (app library tree `2b9f16dc65c3`).

Creating a store in the editor can optionally match its app. Last verified on 21 December 2026 at `aff33fe8`.

**Internal preview only.** The Market editor shows the item name, then Quantity, Details and Brand. Tap + twice to go from four bananas to six. Put “Two ripe” in Details directly below the quantity and choose Done. The shopper sees one row with the quantity and the note. Cancel discards the item changes. Confirming a new store saves that store separately. Leave the themed layout out of public guidance until rollout. Field order last verified on 20 December 2026 in Flutter on local commit `7872b00a`. The earlier two-shopper web check used `e83260a8`.

**What it does.** Every item can be changed after it is on the list: its name, brand, details (like "Größe 3" or "1,5 %"), quantity and store. The same sheet is where someone says „Ich bringe das“ (see "Lists and claims"). The list row shows the quantity in bold in front of the name („6× Bananen“) and the brand and details in small text under the name. The sheet does not delete; to remove an item, tick it off.

**How to get there.**
1. Open the „Liste“ (EN: "List") tab.
2. Tap the item name, quantity or details. On a computer you can also right-click the name or use F2 with the item focused. The checkbox ticks off the item.
3. In the sheet „Bearbeiten“ (EN: "Edit") change „Bezeichnung“ (EN: "Name"), „Marke“ (EN: "Brand"), the amount with − and + (a screen reader changes „Menge“, EN: "Quantity", by swiping up or down), or „Eigenschaften“ (EN: "Details"), or pick another store with the store chip. It also offers „Neuer Laden“ (EN: "New store", the row with a plus) to add a store and pick it. Snacklist remembers the new store the next time the item is added.
4. Tap „Fertig“ (EN: "Done") to save (a screen reader then says what changed, for example „Name auf Kosmetiktücher, Menge auf 2 und Laden auf Edeka geändert“, EN: "Changed name to Kosmetiktücher, quantity to 2 and store to Edeka"), or „Abbrechen“ (EN: "Cancel") next to it to drop every change and close the sheet.
5. Renaming an item to exactly the name of something already open on the same list (capital letters, spaces, and ae/oe/ue for ä/ö/ü don't matter) does not make a second entry: the two become one. The item already there keeps its name and store, the amounts add up, and „Zusammengeführt: <amount> <name>“ (EN: "Merged: …") shows with „Rückgängig“ (EN: "Undo"). This also holds when the rename was made offline or on two phones at the same moment: once the phone is back online, the two become one. If they cannot be combined (the amount would get too long), Snacklist says „<name> steht schon auf der Liste“ (EN: "<name> is already on the list"), keeps the old name and does not save the change.

Each field's name sits above its field, except the amount, which is one control with − and +; what is typed sits in the middle of the field, left-aligned.

**Never claim.**
- That a swipe deletes or edits an item.
- That the sheet has a delete button; its buttons at the bottom are „Abbrechen“ and „Fertig“. Tick an item off to remove it.
- That Undo after a screen reader's delete always brings back your own quantity: when the item is on the list again by then, the one there stays as it is.
- That items in „Zuletzt verwendet“ (EN: "Recently used") can be edited.
- That an item's category can be changed or a price set here: the app shows neither categories nor prices (see „Categories“ and "Prices and the shopping total").
- That the quantity buttons work on free text like "eine Packung"; they only step numbers.
- That holding an item opens another menu or lets you drag it to reorder the list.
- That renaming to another word for the same thing („Semmeln“ while „Brötchen“ is on the list) or to an item with a brand merges them; Snacklist only points it out („Brötchen steht schon auf der Liste“ with „Zusammenführen“), as when adding.

**Last verified.** 19 December 2026, local changes on `9c6d29b9`. Tapping the item name opened the editor in the German web app. Renaming it to match an existing item merged the two, and Undo restored both.

## Tips on the list

> **Market.** First steps and the actions on Tips remain readable at larger text sizes. [Check the flow](tips.md). Last verified in Flutter tests on 21 December 2026 at local commit `653fd981`.

**Market.** The Tips page in More uses the same colour as the list. Last verified on 21 December 2026 at local commit `fc0e2722` in the page code.

**Internal Market first list preview.** The first grocery stays above First steps. The checklist makes room while item details are open and fades as the last item is checked. Last verified on 20 December 2026 at local commit `3040b025`.

**What it does.** On a new list, once the first item is on the list, a small card „Erste Schritte“ (EN: "First steps") shows at the top (an empty list shows nothing). Its steps are these:
- „Liste angelegt“ (EN: "List started"). Someone who joined the list sees „Liste beigetreten“ (EN: "Joined the list") instead.
- The list owner sees “Invite someone”.
- „Einmal einkaufen“ (EN: "Go shopping once"), with the line „Kästchen zum Abhaken · Name zum Bearbeiten“ (EN: "Tap the box to tick off · Tap the name to edit") under it. Its second sentence says ahead of time where a ticked item goes: to „Zuletzt verwendet“ (EN: "Recently used") at the end of the list, where a tap puts it back. The line shows only while „Einmal einkaufen“ is open, so it is gone after the first tick, the mistaken one too. One tick does it, or one saved change to an item's own details (name, brand, amount, details or store). The rest of the list can wait. A save that only says „Ich bringe das“ does not count.

Each step ticks itself off when it happens; „Einladen“ (EN: "Invite") and „Öffnen“ (EN: "Open") lead there. Done steps belong to the person on that device, across all their lists. Only the X is per list. The card goes once everything is done, or with its X. The X hides it on this device until the person signs out. After signing in again, the card is back if a step is still open. After that, Snacklist shows a short tip only once it is useful: after five typed items without an amount, how to type the amount; after a day alone on the list, an invite; and so on. At most one tip per app start, a new one at most once a day, never while you are typing or a window is open, and a tip goes for good once you use what it is about, tap its X, or have seen it three times. The tip „Artikel bearbeiten“ (EN: "Edit an item") goes as soon as the edit sheet opens, for example by tapping the item name, and it stays gone if you then tap „Abbrechen“ (EN: "Cancel"). After the X, a note says where all tips are: Mehr → „Tipps“ (EN: More → "Tips"), which lists every tip to read again.

**How to get there.**
1. Create a list and add the first item: „Erste Schritte“ is at the top of „Liste“ (EN: "List").
2. Tips come by themselves later. To read them all: „Mehr“ (EN: "More") → „Tipps“ (EN: "Tips").

**Never claim.**
- That tips or the „Erste Schritte“ card sync between devices or members. They are per device and person; only the card's X is per list.
- That the card's X hides it for good: it is back after a sign-out and sign-in while a step is still open.
- That tips show news, offers or Snacklist Premium (they are how-tos and invitations).
- That a tip can be snoozed: the X hides it for good, and the „Tipps“ page shows it again.
- A Siri tip on the list: none shows today, on any device, until Siri without the Shortcut is announced. The Siri card under Mehr → Integrationen & Zugänge shows Apple's own tip for the add phrase on iPhone (one tap opens Shortcuts). Do not describe it as Snacklist's setup, and do not say it replaces Siri's Turn On card.
- A tip about sorting categories in the order of the shop: categories are hidden, so it never shows.
- That Snacklist sees a placed widget everywhere.

**Last verified.** 19 December 2026, local changes on `9c6d29b9`. Widget tests covered the first shopping tip and marking „Artikel bearbeiten“ done when the sheet opens, even if the user cancels.

## Automatic category

**What it does.** When an item is added, Snacklist sorts it into a category on its own, such as Kühlregal for Hafermilch, using a built-in word list in German (about 1,640 terms) and English (about 1,150 words, US and UK: eggplant and aubergine, diapers and nappies, plus plurals and common misspellings), with spelling variants, regional words and small typos. The list is the same for everyone, whatever language the app shows, so a group that writes in both languages gets the same aisles; an English and a German name of the same product count as one item (milk and Milch). It also knows about 270 DIY words (Schrauben, Dübel, Glühbirne, Wandfarbe, Blumenerde …): with a Baumarkt they go to its categories and to that store, without one to „Haushalt“. Anything unknown goes to „Sonstiges“. Words that look alike once umlauts and endings are folded keep their own aisle: "beer" goes to „Getränke“ while „Beeren“ stay in „Obst & Gemüse“, "sage" to „Obst & Gemüse“ while a „Säge“ is a tool, and „Schäufele“ to „Fleisch/Wurst/Fisch“ while a „Schaufel“ is for the garden; with a „Schaufel“ on the list, adding „Schäufele“ is not offered as the same item. A Spiegel, a Kleiderbügel, a Bratpfanne, a Topf and a Kühlpack go to „Haushalt“ (not Drogerie, Fleisch or Kühlregal), a Medikament and a Zeckenzange to „Drogerie“, and "tea lights" to „Haushalt“ (Topfen stays in „Kühlregal“). The app does not show the category (see „Categories“): it only decides where the item sits in its store's section. A category corrected earlier is remembered for that list: the same item lands there next time, also under another spelling of the same word (Karotten, Möhren). This works the same for items added in the app, by voice, through the AI-assistant connection, Siri and Alexa. Items added in the app also get a store: the one you picked on this list for that item before, else the store used most on this list for that category (Kefir goes where the milk goes); an item set to „Ohne Laden“ stays without one.

**How to get there.**
1. Type an item in the add bar on the „Liste“ tab and add it. Its category is not shown; it decides the item's place in its store's section.

**Never claim.**
- That users can see or change an item's category in the app: categories are hidden.
- That it understands every word, or any typo; very short words and unusual typos stay in „Sonstiges“ on purpose.
- That it uses AI or learns across lists; each list's corrections stay in that list.
- That it works for languages besides German and English.
- That it knows which language a word is in: a word means one thing for every list, so "paprika" goes to „Obst & Gemüse“ (the German Paprika, a bell pepper), not to the spices.
- That Siri needs no first tap, or that "Add milk to Snacklist" may be named before 1.0.2 is live, or that it always goes to Snacklist without a choice. The first time, iOS asks to turn Snacklist shortcuts on. Natural phrases stay on the don't-promise-yet list until the 1.0.2 build (1652 or later, with #815) is live in the App Store, confirmed by Snacklist Ops' read-back. On "Add milk to Snacklist", iOS may show a Snacklist-or-Notes card the user has to tap. (The Alexa skill is live for everyone since 16 November 2026.)
- That Siri, Alexa or AI-assistant adds get the store a category usually goes to: they get the item's own store, a brand's store, or dm or the Baumarkt for their items, nothing else.

**Offline.** An item added without a connection gets its category once the connection is back, and then moves to its place in the list. Online, items arrive already sorted.

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German): look-alike words such as beer and Beeren in their aisles and not offered as the same item; in a test build with categories shown, their headings. Earlier: 28 November 2026, code version 15145842, in the web app (German): beer, Bier, Beeren, rolls, sage, Säge, Schäufele and the rest in their aisles, and look-alike words not offered as the same item; in a test build with categories shown, their headings. Earlier: 27 November 2026, code version 72516831, in the web app (German): beer, Bier, Beeren, rolls, sage, Salbei, Säge, Schäufele, Schaufel and Rohrnudeln each in its own category, Baumarkt items in their categories, and „Schäufele“ next to „Schaufel“ not offered as the same item while typing. Earlier: 26 November 2026, in the web app before it reached the main code: German „mil“ offers „Milch“; switched to English under Mehr → Einstellungen → Sprache without a reload, "mil" offers "Milk", "Millet", "Oat milk" and no German word, "tomat" offers "Tomatoes", "peanut butt" offers "Peanut butter"; eggplant, nappies and peanut butter added in English and filed under produce, drugstore and pantry. Earlier: 26 November 2026, code version e6697500, in the web app (German): beer, Bier, Beeren, rolls, sage, Salbei, Säge, Schäufele, Schaufel and Rohrnudeln each in its own category, and Baumarkt items in their categories. Earlier: 23 November 2026, code version d023441d, in the web app (German): beer, sage, rolls and their look-alikes each filed in the right category behind the scenes, with no heading on the list. 22 November 2026, code version 746d8d09, in the web app (German): beer, sage, rolls and their look-alikes and a Baumarkt's words, each filed in its category (then shown as headings); Siri's endpoint filing Gurken under „Obst & Gemüse“ and Klopapier under „Haushalt“. 19 November 2026, code version af0287cf: the same words and Siri's endpoint filing Gurken, Klopapier, milk, eggs and bread. Earlier: 18 November 2026, code version 0ca5dcc9, in the web app (German), and the same words through Siri (English). The store by category: checked in the code, 19 November 2026, code version af0287cf.

## Categories (hidden in the app)

Items are still classified automatically. The shopping list has no category headings and shoppers choose a store in item details. Use „Läden“ / “Stores” to manage stores.

**Never claim** that shoppers can pick, rename or reorder categories in the app.

**Last verified.** 28 December 2026 at `6268578e`, German web list, item details, stores and saved category for Joghurt.

## Stores, walk order and the sections of the list

Under More → Settings → Display (Mehr → Einstellungen → Anzeige), “Start with lists collapsed” / „Listen beim Start eingeklappt“ is off by default. Turn it on to fold all sections, including “No store” and “Recently used”, on every list on this device at each fresh start. Tap a heading to open it. Your choices last through tab changes, list switches within a household and resume. Turn it off to restore your saved folds on the next launch. Last verified locally on 1 January 2027 with Flutter tests based on `70253bec`.

> **Market.** Both store pickers track the latest search. The store-app step is optional. Last verified locally on 26 December 2026 against `82fbe761` with the pilot changes (app tree `561694f23cda`).

At large text sizes, the item count and arrow can move below the store name so the name stays readable. Last verified in the private Market pilot on 21 December 2026 at `5d21b541`.

**Market.** During store creation, add an app shortcut or skip it and keep the store. Last verified on 21 December 2026 at `aff33fe8`. When only stores are editable here, tap **Läden** / **Stores** at the top of the list. Tap or drag a number to move a stop. Tap a name to rename or delete it. Removing a store keeps the groceries under **Ohne Laden** / **No store** and removes that store’s aisle order. Other members of the same list see the new order. A single stop needs no number or shared-order hint. Do not promise that an assistant can reorder the stops. Last verified on 21 December 2026 at 05b32cfb with two local shoppers, English and German Flutter web and widget tests.

> **List access.** A list has its own stores and walking order. Changes are shared within that list. Assistants show the open count for each store and put items without a store last. A shopper can move several items to a store at once. A new list starts with its own settings, even when both lists have the same members.
>
> **Earlier verification.** 23 December 2026, rebased onto main 7555d046. Earlier: 20 December 2026, local changes based on bdfedd48, independent list and MCP store order tests.

**What it does.** The list is split into one section per store (only stores that have something on the list), then „Ohne Laden“. Inside a store, items follow that store's own walking order, without headings in between, so the list follows the way you walk through the shop. An item moves to another store in its edit sheet, and the list remembers which store an item belongs to. A new item added in the app with no store of its own goes to the store used most on this list for its category (Kefir goes where the milk goes). The list itself never drags: the order of the stores is changed in „Anpassen“. A new list has the stores you picked at the start; you can change their order and add your own stores (Rewe, the market, the bakery), each with its own walking order, rename them or delete them. A store called „Baumarkt“ (onboarding offers it too) brings a Baumarkt walking order (paint first, garden by the tills), and DIY items such as screws, paint or potting soil go to it on their own. Each item shows a small picture when its name says what it is (about 1,400 everyday items in German and English, from bananas to gift cards and screws); anything else shows a plain rounded square instead of a guess. New item pictures can arrive without an app update; the list's contents are never sent for that.

**How to get there.**
1. Open the „Liste“ tab (EN: "List"): each store is a section; tap a store's name to fold it, tap again to unfold it. A folded store stays folded on this device until you sign out.
2. Holding or right clicking a store's name on the list does nothing.
3. Tap the item name (or right-click it), tap the store chip and pick a store to put it in that store. It shows in its new store's walk right away and stays there.
4. On the list, tap „Anpassen“ (EN: "Edit") top right: the stores in list order. Drag the handle to reorder, the trash icon deletes a store, „Laden hinzufügen“ (EN: "Add store") adds one; a name you have already, in any spelling of upper and lower case, keeps the window open with „Einen Laden „Lidl“ gibt es schon.“ (EN: "A store named “Lidl” already exists."). Tap a store to rename it (its name on top).
5. Right after adding an item (in the row of buttons above the field) or while editing one, open the store chip and tap „Neuer Laden“ (EN: "New store", the row with a plus), type the name and press Enter: the store is created and chosen for the item.

**Never claim.**
- Store logos, chain colours or official store maps. Store names appear as plain text above their items. The walking orders are researched defaults that can differ from a real shop.
- That items or stores can be dragged around on the list; moving an item is the edit sheet's store choice, and ordering lives in „Anpassen“.
- That holding a store's name opens the store; only „Anpassen“ does.
- That a store's order of categories can be changed: categories are hidden (see „Categories“).
- That the app knows a store's prices, opening hours or locations.
- That every item gets a picture, or that the pictures come from AI or from your own lists. They come from a fixed table of item names that comes with the app and that Snacklist can extend from snacklist.app.
- That stores can be added, renamed or deleted without a connection; the app asks for one.

**Note.** The onboarding skip hint says „Du kannst sie später unter Liste → Anpassen anlegen.“ / "You can add them later under List → Edit."

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German): a Baumarkt store and its sections in walking order, and the row icons. Earlier: 28 November 2026, code version 15145842, in the web app (German): a Baumarkt store and its sections in walking order, the row icons, and adding and deleting stores under „Anpassen“. Earlier: 27 November 2026, code version 72516831, in the web app (German): a Baumarkt store and its items in walking order, and the items' icons. Earlier: 26 November 2026, a review drive before it reached the main code (release web build, German): an item moved to another store through its store chip shows at its new place at once and stays there when the server answers; stores on the same order keep one order (automatic tests). Earlier: 26 November 2026, code version e6697500, in the web app (German): a Baumarkt store and its items in walking order, the row icons, and a store made through the API in its walking order. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): a Baumarkt store and its items in walking order, the row icons, and a store made through the API in its walking order. Earlier: 24 November 2026, code version 8290425e, in the web app (German): a Baumarkt store and its items in walking order, and a store and its order set over the API showing in the app. Earlier: 23 November 2026, code version d023441d, in the web app (German): adding a Baumarkt with DIY items landing in its section in walking order, „Läden“ and a store's page with only its name. 18 November 2026, code version 0ca5dcc9, in the web app (German). „Anpassen“ top right and the „Ohne Laden“ section: 19 November 2026, code version af0287cf, in the web app (German); the store by category: checked in the code.

## Opening a store's app

> **Market.** A failed store shortcut can be tried again from the list without checking off another item. [Check the flow](store-apps.md). Last verified in Flutter tests on 21 December 2026 at local commit `653fd981`.

**Market.** Match a store to a chain to add its app shortcut. The shopper can skip the shortcut and choose later in Stores. No retailer account is connected. Last verified on 21 December 2026 at `aff33fe8`. A store added elsewhere can prompt a match with a chain. Look below **Laden hinzufügen** / **Add store** in **Läden** / **Stores**. It leaves groceries in place while you shop. Tap the name to manage a match or choose an app. Its button sits beside the store heading on your list. The first tip names the app. Last verified on 21 December 2026 at 05b32cfb in Flutter, Chromium and WebKit using a local test assistant and a simulated launcher. Keep the existing retailer and device restrictions below.

**What it does.** On for everyone since 25 November 2026. Snacklist can recognise that a store on the list belongs to a supermarket or drugstore chain, for example Lidl, ALDI SÜD, REWE, EDEKA, Kaufland, PENNY, Netto, dm or Rossmann in Germany, and the big chains in Austria, Switzerland, France, the Netherlands, Poland, Italy and Spain. A store named IKEA is matched too, in the 22 countries where Inter IKEA's main IKEA app is offered (Greece, Cyprus, Bulgaria, Iceland and the Baltics have their own IKEA apps, not covered), and gets the main IKEA app's button; The big German DIY chains (OBI, HORNBACH, BAUHAUS, toom, hagebaumarkt, Globus Baumarkt, Sonderpreis Baumarkt, and HELLWEG and B1 Discount without an app) are matched the same way, and so are OBI, HORNBACH, BAUHAUS and hagebau in the other countries where they have stores; a store named just „Globus“ is asked whether it is the supermarket or Globus Baumarkt; IKEA and the DIY chains are never offered as chips in the setup. Once a store is matched to its chain („zugeordnet“), it gets a small button at the end of its name line on the list. The button opens the chain's own app on the phone, for example Lidl Plus for coupons at the checkout. If the app isn't on the phone, the button opens its page in the App Store or Google Play instead. On an iPhone most chains' apps now open directly too (EDEKA, Lidl Plus and Kaufland among them); for the others the App Store page opens, with „Öffnen“ there. In the browser version it opens the app's store page. The store keeps the name you gave it. Where a chain has two apps (BILLA and jö Bonus Club in Austria, for example), you pick which one the button opens. The first time, a short line under the button says what it does. When you tick off the last item of such a store, its part of the list goes away, and with it the button. So a card at the top of the list says „Lidl ist erledigt“ / "Lidl is done", with „App öffnen“ / "Open app" right at the checkout. A screen reader reads it out as it appears („Lidl ist erledigt. Lidl Plus öffnen.“) and moves there. Only whoever ticked in that store in the half hour before sees it; someone at home who only added things does not. The X closes it until the store is finished again; it also goes away on its own after an hour, and when you leave Snacklist, for example to open the store's app, it is gone when you come back.

**How to get there.**
1. When you set up a new list, the store step offers the chains of the country the phone is set to. A store you tap there is already matched: nothing is asked about it later.
2. When you add a store (Liste → „Anpassen“ → „Laden hinzufügen“, or „Neuer Laden“ while adding or editing an item), matching chains appear under the name as you type. Tap one, or save your own name: if it is a chain's, Snacklist asks once, for example „Ist das Lidl (Deutschland)?“, with „Ja“ or „Nein, so lassen“.
3. Stores you had before are asked once each from a card at the top of the list: „Ist dein „Lidl“ die Kette Lidl (Deutschland)?“.
4. In a store's details (Liste → „Anpassen“ → the store), the „App“ card opens the app and, for a chain with two apps, lets you choose one. Below it, „Zugeordnet: Lidl · Deutschland“ with „Ändern“ and „Zuordnung aufheben“, or „Kette zuordnen“ for a store without a chain.

**Never claim.**
- That a store is „verbunden“, "linked" or "connected" to a chain, or that Snacklist works with, partners with, is endorsed by or shares anything with the chains. Snacklist only recognises the chain by its name and the phone opens the chain's app; nothing about the list goes to the chain. Say „zugeordnet“ / "matched".
- That the card knows you are at the checkout or in the store. It only follows the ticks.
- That it opens a loyalty card, coupons or a specific screen inside the chain's app. It opens the app's start, or its store page.
- Store logos, app icons or chain colours: chain names are plain text.
- That the store's location is used. The phone's region only decides which country's chains come first, and which chains the setup offers (in the browser: the browser's language setting).
- That a chain with two apps asks which one during the setup: it takes the chain's default app; the store's details change it.

**Note.** The note on store names („Ladennamen wie dm, Lidl oder EDEKA …“) is no longer in the app; it is in the Impressum (Ladennamen) and the English imprint (Shop names).

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German): a store matched while it is typed, its app card, the „… ist erledigt“ card; in a test build without it, none of that. Earlier: 28 November 2026, code version 15145842, in the web app (German): a store matched while it is typed, its app card and the key in its header, the „… ist erledigt“ card; in a test build without it, none of that. Earlier: 27 November 2026, code version 72516831, in the web app (German): a store matched while its name is typed, the „App“ card and the list header's key, the card after a store's last item; and in a test build with it switched off, none of it. Earlier: 26 November 2026, in the app's automatic tests (not driven): a screen reader reading the „… ist erledigt“ card as it appears and moving to it. Earlier: 26 November 2026, code version e6697500, in the web app as users have it (German): REWE offered while typing „Re“, „Ist das Lidl (Deutschland)?“, the store's „App“ card and the button on the list opening Lidl Plus's Google Play page, the setup's store step with the chains of a browser set to Germany and none for one set to the US, „Neuer Haushalt“ with the chains, and the „… ist erledigt“ card. Earlier: 25 November 2026, code version 448caf1d (the card going away on leaving the app: widget tests only, 25 November 2026), in the web app (German): nothing of it on the build users had then; in a test build, a matched store's app card and key and the „… ist erledigt“ card. Earlier: 24 November 2026, code version 8290425e, in the web app (German): nothing of it on the build users have; in a test build, a store named „Globus“ asked „Welches Globus?“ with „Globus“ and „Globus Baumarkt“, the app buttons, and the done card after a store's last item. Earlier: 23 November 2026, code version d023441d, in a test build of the web app (German): chains offered while typing, „Ist das Lidl (Deutschland)?“, the App card and the store's key, „… ist erledigt“ with „Lidl Plus öffnen“, and IKEA recognised. 21 November 2026, code version 01119769, in a test build of the web app (German): REWE offered while typing „Re“, „Ist das Lidl (Deutschland)?“ for „Lidl am Markt“, the store's „App“ card and the button on the list opening Lidl Plus's Google Play page, the short line going after the first tap; the setup's store step with a browser set to Germany and to Austria, and „Neuer Haushalt“ set to Austria. Without it, as users had it then: no chain offered, nothing asked, no button. The phone apps' opening of an installed app was not checked (no phone). The iPhone opening the chain's app directly (URL schemes and the chains' own links): 21 November 2026, in the unit tests and an iOS Simulator check of the opening step; not yet on a phone. The „… ist erledigt“ card: 22 November 2026, code version 002cfcb8, in a test build of the web app (German, two members): it came after the ticker's last tick, „App öffnen“ opened Lidl Plus's Google Play page and the card stayed, the member who only added saw none, a store without a chain got none, the X held after a reload, and a new item ticked off brought it back; 310 % text kept the button under the title; a card closed while offline stayed closed once the phone was back online. Store names up to 40 characters wrap in full (widget tests). The „Welches Globus?“ question was driven in the web app on 23 November 2026 (code version 42c8a2b55, German, in a test build): a new store „Globus“ asks with „Globus“ and „Globus Baumarkt“, an existing store „Globus“ on the list asks „Welche Kette ist dein „Globus“?“.

## The list in your walking order

Each list has its own walking order per store. The people sharing a list share that order. Automatic detection has a separate setting.

**Verified on 28 December 2026 at `6268578e`.** On the local web build, five ticks followed by a manual detection run moved the order closer to the walk. The settings switch was on. This check did not test opting out or the automatic schedule.

**What it does.** Snacklist learns the order in which you walk through a store from the timing of ticks. You can also move an item by hand or turn automatic detection off.

**How to get there.**
1. „Liste“ (EN "List"): each store in its learned order.
2. Tap the item name → „Neben …“ (EN "Next to …") → „Ganz vorne“ or another item → „Fertig“ (EN "Done").
3. Open More › Settings › Detect trips from my ticks to change the preference.

**Never claim.**
- That it is available to everyone, or that it is coming soon.
- That Snacklist uses the location, GPS, Wi-Fi or the store's map. It uses only when items are ticked off.
- That the list matches the walk after one shop; it gets closer with each shop.
- That ticks by Siri, Alexa or an AI assistant teach the order. Only ticks in the app do.
- That pharmacy shops are detected or teach anything (they aren't and don't).

**Unverified.** The iPhone and Android apps (only checked in the web app). Detection on its own schedule (every 5 minutes) was not waited for; our checks ran it at once.

**Last verified.** 27 December 2026 on the removal branch based on `33d0999d`, with Flutter widget tests in English and German.

## Live sync between list members

With either reduced motion or animations disabled, the retry arrows stay still. The status can fade between messages. The retry stays available after an error.

**Last verified for retry motion.** 21 December 2026 on `9be289f9` in Flutter tests, including a change during a slow response.

**Market.** A person’s name or a count shows new additions. If the connection drops at the same time, both updates have room above the groceries. A partner can restore an item before you do. That removes the old Undo action. Last verified in Flutter tests on 20 December 2026 at local commit `b0a1a1ce`.

> **List access.** Only members get changes to this list. Removing someone from one list leaves other shared lists alone. The app checks access again when a device reconnects.
>
> **Earlier verification.** 19 December 2026, code version 74f0b85f, web test with two signed-in shoppers and an offline removal.

**Internal preview only.** A new item from another shopper has a tinted row. Their name can take the place of the character in the sign. When space is tight the sign can show just the count. The full label remains available to screen readers. Last verified on 20 December 2026 in Flutter tests on local commit `59e8a88f`.

**What it does.** Everyone on a shared list sees changes to it live. When a partner adds, ticks off, edits or moves an item, it shows on the other phone within a couple of seconds, with no reload. New items from a partner are highlighted, and the floating bar at the top of the list says how many are new and from whom, until they have been on screen for a moment. When a partner leaves the list, what they added stays on the list but no longer counts as new from them.

**How to get there.**
1. One person opens the list menu and taps „Einladen“ (EN: "Invite"); the other opens the link or enters the code.
2. Open „Liste“ (EN: "List"). Changes appear on its own.
3. In the floating bar at the top of the list: „1 neu von Noah Brandt“ (EN: "1 new from Noah Brandt"); on a phone it shows right below the button top left that names the list. While the phone is offline or syncing has trouble, a card under the bar says so and then folds into a small pill next to that button (see "Working offline"); nothing shows while changes are simply being sent. While the add field's sheet is open, this bar steps aside and comes back when the sheet closes.

**Never claim.**
- Sync with people outside the list, or with a read-only guest view.
- That every change sends a push. A separate setting on supported phones covers [new additions](#notification-when-someone-adds-something).
- That the list updates with the app fully closed in the background.

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German): a partner's „Kaffee“ marked „Neu“ within a second with „1 neu von Noah Brandt“, and a partner's claim, both live. Earlier: 28 November 2026, code version 15145842, in the web app (German): a partner's new item marked „Neu“ and a partner's claim, both live. Earlier: 27 November 2026, code version 72516831, in the web app (German): a partner's new item marked „Neu“, a partner's „Ich bringe“ at once, and the top bar with a partner's add and offline. Earlier: 26 November 2026, code version e6697500, in the web app (German): a partner's new item arriving in the top bar while the list is open. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): a partner's new item arriving in the top bar while the list is open. Earlier: 24 November 2026, code version 8290425e, in the web app (German): a partner's new item arriving in the top bar while the list is open. Earlier: 23 November 2026, code version d023441d, in the web app (German): a partner's new item on the other screen within a second, marked „Neu“, with „1 neu von Noah Brandt“. 19 November 2026, code version af0287cf, in the web app (German): a partner's new item arriving live at the top bar, and Premium arriving and lapsing live in a second browser. Earlier: 18 November 2026, code version 0ca5dcc9, in the web app (German). The places of the news line and the pill next to the new top-left button: checked in the code on 19 November 2026, code version af0287cf.

## Working offline

**Verified on 28 December 2026 at `6268578e`.** Six offline entries reached the server only after the browser reconnected. Their names and quantities matched online entry.

**Market.** “Saved on this device.” means the other shopper may still be waiting for the change. “Sync paused” offers Retry. When a change is refused, the message names the affected grocery. Last verified in Flutter tests on 20 December 2026 at local commit `b0a1a1ce`.

> **List access.** After the app learns that you lost access, it clears that list’s saved copy and pending edits. If a list moved during conversion, the server refuses a stale add instead of putting it on the first list. You can add the item again on its intended list. Someone still offline can see data they already downloaded.
>
> **Earlier verification.** 19 December 2026, code version bd370ca5, database tests and a two-browser removal with a queued change on a migrated list.

**What it does.** The shopping list keeps working without a connection: adding, ticking off, putting back and editing items all show up immediately and are sent automatically once the phone is back online. The app also opens offline and shows the last list it had. A dark card at the top of the list says „Offline“ as soon as the phone loses its connection (flight mode, Wi-Fi off), with no tap needed (right after the app starts or comes back to the front, it first waits up to 10 seconds for the server, see step 4), and goes away on its own a moment after the connection is back, when changes from other list members arrive again right away; it folds into a small „Offline“ pill after about 3 s or as soon as the user scrolls. When the server has trouble instead, and the app's own retry a few seconds later fails too, a yellow „Sync gestört“ (EN: "Sync failing") card says the changes are saved on the phone; a tap tries again, and once it works the card simply goes away. A single hiccup that the retry gets past shows nothing. Nothing shows while everything is in sync. Suggestions while typing still work offline, from items used on the list before, even with a typo or part of a word, and the empty field still shows what is due again. A few settings-type actions (reordering stores, adding, renaming or deleting a store, adding, renaming, reordering or deleting a list, joining a list, exporting data, deleting the account, sending feedback) need a connection and say so, also while the dialog or sheet they were started from is still open. If someone else added the same item while you were offline, your add becomes theirs when it syncs (no second row), and what you did to it offline, like ticking it off, goes to theirs. Amounts typed offline are read the same way as online, also as words („zwei Gurken“, "two apples"). Brand and details typed offline („Windeln Pampers Größe 3“) are sorted out when the add syncs, as for an online add. Someone with several lists can switch to another one while offline: what they changed in the first is still sent once the phone is back online, without opening it again.

**How to get there.**
1. Open „Liste“ (EN: "List") and use it as usual with the connection off.
2. The card „Offline“ shows under the bar at the top of the list: „Änderungen werden synchronisiert, sobald du wieder online bist.“ (EN: "Your changes will sync once you're back online."). After about 3 s, or when you scroll or swipe it up, the card shrinks into the small „Offline“ pill next to the list name at the top left, left of „Anpassen“ (EN: "Edit"); tap the pill to read the card again. While the add field's sheet is open the card or pill steps aside with the bar at the top and comes back when the sheet closes.
3. When the connection returns, the card or pill goes away on its own within a few seconds, with no tap and no message. If it says „Sync gestört“ (EN: "Sync failing") instead, tap it to try again.
4. Opening the app or coming back to it: the card waits up to 10 s for the server before it says „Offline“, so a slow start shows no card. In flight mode it shows after about two and a half seconds, once the phone has kept saying there is no network and one more try has failed. A phone that reports no network when the app opens, also while its mobile data is just waking up and the first tries fail for under a second, and also when the phone never says the network is back, no longer brings the card up (checked in the web app with the browser made to report no network, with an old login, a slow live connection and a connection that fails for 0.8 s, with and without the browser saying it is back; not yet on an iPhone). If the server answers with errors (the connection itself is there), „Sync gestört“ can show sooner, within a few seconds.

**Never claim.**
- That a partner sees offline changes before they sync.
- A "back online" or "synced" message: the indicator just goes away (screen readers hear „Synchronisiert“ after a tapped retry only).
- That reordering stores, adding or changing stores or lists, feedback or account actions work offline.
- Offline voice dictation to a server: dictation stays on the device, but splitting text into items needs a connection.

**Unverified.** Offline sign-in, and a first start offline before the list was ever synced (not covered by the automatic tests or read in detail). On an iPhone itself: the start without the card was checked in the web app with the browser reporting no network while the server answered, the way iPhones do, not on a phone.

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German): lines added offline, and no „Offline“ flash when the app starts. Earlier: 28 November 2026, code version 15145842, in the web app (German): lines added offline get the same name and amount as online, and no „Offline“ flash when the app starts. Earlier: 27 November 2026, code version 72516831, in the web app (German): lines added offline get the same amounts as online, and an app opened again without a connection shows no false „Offline“. Earlier: 26 November 2026, code version e6697500, in the web app (German): items added offline getting the same name and amount as online, and a cold start without a connection showing the list without „Offline“. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): lines added offline get the same names and amounts as online, and a restart without a connection shows the list without „Offline“. Earlier: 24 November 2026, code version 8290425e, in the web app (German): lines added offline get the same names and amounts as online, and a restart without a connection shows no false „Offline“. Earlier: 23 November 2026, code version d023441d, in the web app (German): lines added offline with the same name and amount as online, and no „Offline“ on a start with a working connection. 22 November 2026, code version 746d8d09, in the web app (German): lines added offline get the same amounts as online, and the app opened again on a working network shows no „Offline“. 21 November 2026, code version 01119769, in the web app (German): lines added offline get the same amounts as online; starts on a working network with the browser reporting no network show no card, also when it never reports the network back and when the connection fails for the first second; a start in flight mode shows it after 2.3 s. Earlier: 20 November 2026, code version c8e08241, the same starts with an expired login and a slow live connection; 19 November 2026, code version af0287cf, in the web app (German).

## Decluttered list

Tap the list title to see „Listen“ / “Lists”. A shared list shows its head count. The voice default has a separate label. Tap a row to open it or use „{name} verwalten“ / “Manage {name}” to see members and options. Owners and admins can invite someone from there.

The picker also offers „Neue Liste“ / “New list” and „Mit Code beitreten“ / “Join with a code”. A new list is private until you share it. Opening a list leaves the voice default unchanged.

**Last verified.** 28 December 2026 at `6268578e`, German web picker, management, create and join screens. English labels checked in the translation file.

## Theme: System, light, dark

**Last verified on 28 December 2026 at local commit `ebec3de3` in Flutter tests.** Market is the only app design in this branch. No design flags are required.
**Market.** Dark raised controls use a tinted rim and shadow. The phone controls its status icons. Market gives the clock a readable background. Verified on 27 December 2026 at local commit `976fcaa031e1` (app library tree `2b9f16dc65c3`).

**Market.** Your colours follow you into Account, Usage data and Notifications & Reminders. They also stay in the name editor and the reminder sheet. Last verified on 21 December 2026 at local commit `fc0e2722` in Flutter widgets.

**Internal Market sharing preview.** The list picker and invitation use your own colours. A friend you invite sees the same groceries in their own theme. Last verified in Flutter tests on 20 December 2026 at local commit `d610cb55`.

**Market.** The device’s list colour carries through to the List and More tabs, desktop navigation and the mobile browser prompt. This choice leaves the other person’s theme alone. Last verified in Flutter tests on 20 December 2026 at local commit `b0a1a1ce`.

**Market.** Your colours follow you into More, Integrations & Access and Settings. On this device you can change the list theme separately from the light or dark appearance. Other shoppers keep their own colours. Last verified in Flutter tests on 21 December 2026 at local commit `06ce69e8`.

**What it does.** The user chooses between „System“ (follow the device), light and dark in one three-part switch. The choice applies immediately across the whole app and is remembered on that device, also after signing out. By default the app follows the phone's or browser's own light/dark setting. With very large text the three choices show as a list of round buttons, one under the other, and long words on More and in Einstellungen break onto the next line with a hyphen instead of getting smaller.

**How to get there.**
1. „Mehr“ (EN: "More") → „Einstellungen“ (EN: "Settings").
2. Under „Darstellung“ (EN: "Appearance") tap „System“ (EN: "System"), „Hell“ (EN: "Light") or „Dunkel“ (EN: "Dark").

**Never claim.**
- That the choice follows the account to other devices.
- A scheduled or automatic day/night switch beyond „System“.
- The old label „Wie Gerät“ for the theme (it is „System“ since 2026-11-01).

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German and English): the light theme in German and the dark theme in English, on the list, the add sheet, Mehr and Einstellungen. Earlier: 28 November 2026, code version 15145842, in the web app (German): „Dunkel“ kept over a reload, and at 200 % text the three choices as a list and long words broken with a hyphen. Earlier: 27 November 2026, code version 72516831, in the web app (German): „System“ first, „Dunkel“ kept over a reload. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): the list, the switcher, the add sheet, Mehr and Einstellungen in the look users have. Earlier: 24 November 2026, code version 8290425e, in the web app (German): the list, the switcher, the add sheet, Mehr and Einstellungen in the soft look. Earlier: 19 November 2026, code version af0287cf, in the web app (German): „Dunkel“ chosen and kept after a reload. Earlier: 18 November 2026, code version 0ca5dcc9, in the web app (German).

## A look without hexagons

**What it does.** Switched on for everyone since 22 November 2026, and not announced. The app's controls and cards lose their hexagon shapes and get soft rounded corners: buttons, fields, chips, tabs, check boxes, badges, the cards on „Mehr“ (EN "More") and the sheets. Radio buttons are round. Only buttons still stand on a dark edge; cards, the tab bar and the add field lie flat with their outline. Everything stays where it was, with the same words, in light and dark. The look is set when the app starts, so a phone shows it from the next start after the switch reached it.

**How to get there.** Nothing to do: it shows on every screen.

**Never claim.**
- That it is new in a particular app version: it is switched on from the server, not with an update.
- That a change in the app extends to the Home Screen widgets, store pictures or website. The website has a separate rollout. See „App icon“ below for the app icon.
- That anything moved or was renamed: only shapes and shadows changed.

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German): the list, the sheets, Mehr, Einstellungen and „Läden“. Earlier: 28 November 2026, code version 15145842, in the web app (German): the list, the sheets, Mehr, Einstellungen and „Läden“. Earlier: 27 November 2026, code version 72516831, in the web app (German): the list, the sheets, Mehr, Einstellungen and Läden. Earlier: 26 November 2026, code version e6697500, in the web app (German): the list, the switcher, the add sheet, Mehr, Einstellungen and „Läden“ in the new look, also at 200 % text. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): the top bar, „Läden“, a store's screen and the edit sheet. Earlier: 24 November 2026, code version 8290425e, in the web app (German): the top bar, „Läden“, a store's screen and the edit sheet without hexagons. Earlier: 23 November 2026, code version d023441d, in the web app (German): every screen rounded, with no switch needed. 22 November 2026, code version 62a33a4da, in the web app with the switch on (German light, English dark, the list at 200 % text) and in the app's goldens (German and English, light and dark, smallest and largest text).

## Keyboard focus

**Market.** Moving focus to your selected list colour adds a separate outline around the tile. The selection stays visible and the tile stays in place. Last verified on 21 December 2026 at local commit `503c4bc6` in Flutter tests of the four colours in light and dark.

**What it does outside the preview.** When someone moves through the app with a keyboard (or a switch or remote), the control that has focus gets a blue outline drawn inside its own edge: the edge turns blue and a band grows inward from it. On yellow controls (the main button, a picked store chip, the selected tab) the outline is dark navy instead. Nothing around the control moves or gets covered, so spacing looks the same with or without focus. This works on buttons, text fields, chips, list rows, the suggestions while adding, the stores screen, the rows in „Mehr“ (EN "More"), „Einstellungen“ (EN "Settings") and the list menus, and most cards. A text field keeps the outline while you type in it, also after tapping it. Light and dark, with or without hexagons.

**How to get there.** Nothing to do: press Tab on a keyboard (web, tablet with keyboard), or tap into a text field.

**Never claim.**
- That every control in the app has the new outline: the „Was brauchst du?“ (EN "What do you need?") field on the list shows only its cursor.
- That it changes anything for touch use other than text fields.

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German light, English dark): the focus ring Tab by Tab on the guided start, the list, the add sheet, „Läden“, Mehr and Einstellungen. Earlier: 28 November 2026, code version 15145842, in the web app (German light, English dark): the focus ring Tab by Tab on the guided start, the list, the add sheet, „Läden“, Mehr and Einstellungen. Earlier: 27 November 2026, code version 1bf04921, in the web app (German, light and dark): the guided start's „Wo kauft ihr ein?“ step with the own-store field open, the list, the add sheet, „Läden“, „Mehr“ and „Einstellungen“, Tab by Tab; nothing drawn past a control, an outline at every stop except the „Was brauchst du?“ field (its cursor), and Tab never stops on something off screen. Earlier: 27 November 2026, code version 35ccf3e5 (rows in „Mehr“ and „Einstellungen“ still grey then).

## App icon

The app launcher and splash screens use the Market apple. Check each store listing, website and third-party icon separately before describing it. Do not promise that users can choose an icon.

**How to get there.** Nothing to do: it comes with the app update.

**Never claim.**
- That the icon and the new look of the screens came together: the screens lost their hexagons from the server, for everyone, on 22 November 2026 (see „A look without hexagons“); the icon comes with the app update.
- That this app change also updates the website’s recordings, store screenshots or Home Screen widgets.
- That users can choose between icons. There is one icon.

**Last checked.** 28 December 2026 at `6268578e`, from the asset generator. Device appearance remains unverified.

## App language

**Market.** More → Settings shows which language is in use. Select Language to follow the device or switch to German or English. Last verified in Flutter tests on 21 December 2026 at local commit `06ce69e8`.

**What it does.** The app is available in German and English. It follows the device language by default (English if the device uses neither); the user can override that. The switch is instant, covers the whole app and is remembered on that device. Sign-in and confirmation emails come in the language the app last showed on that account, German or English.

**How to get there.**
1. „Mehr“ (EN: "More") → „Einstellungen“ (EN: "Settings") → „Sprache“ (EN: "Language").
2. Pick „Wie Gerät“ (EN: "Device language"), „Deutsch“ or „English“.

**Never claim.**
- Any language besides German and English.
- That the language setting is stored in the account or follows the user to other devices. (Only the email language goes with the account: emails come in the language the app last showed on it.)
- That Alexa or AI assistants answer in the app's language: Alexa answers in the language of the Alexa device (German or English), AI assistants get German answers.
- That everything is English once the app is set to English: the Siri Shortcut answers in German, and items people typed stay as typed. Suggestions from the catalogue („Aus dem Katalog“, EN: "From the catalog") do follow the app language: German words in German, English words in English, also right after switching. (The sign-in emails follow the app language too: German or English.)

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app: switched to English, kept after a reload, and back to „Wie Gerät“. Earlier: 28 November 2026, code version 15145842, in the web app: switched to English without a reload, and the catalogue following the app's language. Earlier: 27 November 2026, code version e564f49a, in the web app: switched to English without a reload, the suggestions follow at once ("Milk", no „Milch“). Earlier: 27 November 2026, code version 72516831, in the web app (German): English at once and after a reload, then back to „Wie Gerät“. Earlier: 26 November 2026, in the web app before it reached the main code: German „mil“ offers „Milch“; switched to English under Mehr → Einstellungen → Sprache without a reload, "mil" offers "Milk", "Millet", "Oat milk" and no German word, "tomat" offers "Tomatoes", "peanut butt" offers "Peanut butter"; eggplant, nappies and peanut butter added in English and filed under produce, drugstore and pantry. Earlier: 25 November 2026, code version 448caf1d, in the web app (English): Mehr and its pages, Zugänge, adding and ticking. Earlier: 24 November 2026, code version 8290425e, in the web app: Zugänge and ticking in English. Earlier: 23 November 2026, code version d023441d, in the web app: English picked under Mehr → Einstellungen → Sprache and kept after a reload. 19 November 2026, code version af0287cf, in the web app (English): the guided start, quick add, ticking and tips. Not checked in English: the button top left with its household sheet, and „Feedback & Ideen“. Earlier: 18 November 2026, code version 0ca5dcc9, in the web app (English, 27 screens; the switch in Einstellungen). A French browser gets English: 15 November 2026, code version c3ea4261.

## Feedback

> **Market.** Use “Contact support” for a note or an idea. A shopper can check a screenshot again without turning its attachment back on. [Check the flow](feedback.md). Last verified in Flutter tests on 21 December 2026 at local commit `653fd981`.

**What it does.** Users can send Snacklist Support a short note from inside the app: a bug, an idea or anything else, up to 2000 characters. They can optionally say Snacklist Support may contact them. The app attaches its version, device type and language, but never anything from the shopping list on its own. If there is no connection the note stays in the form and can be sent again. The same page, „Feedback & Ideen“ (EN: "Feedback & ideas"), lists the user's own notes with their status and Snacklist Support's replies, and a few ideas list members can give a +1.

**How to get there.**
1. „Mehr“ (EN: "More") → „Feedback & Ideen“ (EN: "Feedback & ideas").
2. „An Snacklist Support schreiben“ (EN: "Write to Snacklist Support").
3. Write in „Deine Nachricht“ (EN: "Your message"), optionally pick „Bug“, „Idee“ or „Sonstiges“ (EN: "Bug", "Idea", "Other") and tick „Snacklist Support darf mich dazu kontaktieren“ (EN: "Snacklist Support may contact me about this").
4. Tap „Senden“ (EN: "Send"); the app answers „Danke!“ (EN: "Thanks!") and the note is at the top of „Deine Notizen“ (EN: "Your notes") as „Gesendet“ (EN: "Sent").

**Screenshots and shaking.** When the user comes to More from another screen, the form offers „Bildschirmfoto hinzufügen“ (EN: "Add screenshot") for the screen they were on. The user marks it up with a pen, rectangles and text, and hides what nobody should see with „Verdecken“ (EN: "Cover"), a solid dark box; what it covers is gone from the picture that is sent, not just drawn over. The form then shows the picture with a switch „Bildschirmfoto“ (EN: "Screenshot") and the note „Zeigt alles, was auf dem Bildschirm war, auch Einträge und Namen von deiner Liste. Verdecke vorher, was wir nicht sehen sollen.“ (EN: "Shows everything that was on screen, including items and names from your list. Cover anything we shouldn't see first."). Switched off, no picture is sent. On iPhone and Android a shake asks „Problem mit diesem Bildschirm melden?“ (EN: "Report a problem with this screen?") with „Mit Bildschirmfoto“ / „Ohne Bildschirmfoto“ (EN: "With screenshot" / "Without screenshot"); that form also has a switch „Bildschirmname“ (EN: "Screen name"). „Schütteln für Feedback“ (EN: "Shake to send feedback") under Mehr → Einstellungen turns shaking off.

**Your notes and ideas.** „Deine Notizen“ (EN: "Your notes") shows the user's own notes with their status „Gesendet“, „Gelesen“, „Geplant“ or „Behoben in 1.4.1“ (EN: "Sent", "Read", "Planned", "Fixed in 1.4.1"). A note opens with Snacklist Support's reply when there is one and, for a fixed one, „Was ist neu in 1.4.1“ (EN: "What's new in 1.4.1") linking to the changelog. A count on the „Feedback & Ideen“ row says how many notes have news the user has not opened, a reply or a new status (screen readers: „2 Neuigkeiten“, EN "2 updates"). „Ideen, die wir abwägen“ (EN: "Ideas being considered") lists ideas Snacklist Support wrote; each list can give an idea a +1, and everyone sees only the count, never who voted. That nobody sees who voted is in the privacy policy, no longer under the ideas; there the app says only „Ideen schreibt Snacklist Support.“ (EN: "Snacklist Support writes the ideas."). Replies and status are written by hand; nothing answers automatically.

**Never claim.**
- Feedback from the list screen, or attachments other than one screenshot.
- Shaking in the browser: it is in the iPhone and Android apps only.
- A reply is guaranteed, or a reply time; contact by e-mail only happens if the box is ticked and Snacklist Support chooses to.
- That list contents are never sent: a screenshot shows whatever was on screen; the user decides whether to send one and can cover parts of it.
- That other people see who gave an idea a +1.

**Note.** Peter reads the notes. A daily email summary of new notes is built but not switched on. Don't promise how fast a note is read. Notes also come back in the user's own data export, Konto → „Meine Daten exportieren“ (EN "Export my data").

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German): a note sent from „Feedback & Ideen“ and stored for Snacklist Support. Earlier: 28 November 2026, code version 15145842, in the web app (German): a note sent from „Feedback & Ideen“, „Danke!“ and the note listed as „Gesendet“, stored for Snacklist Support. Earlier: 27 November 2026, code version 72516831, in the web app (German): a note sent from „Feedback & Ideen“ and stored. Earlier: 23 November 2026, code version d023441d, in the web app (German): a note sent from „Feedback & Ideen“, stored as sent. 20 November 2026, code version f9a73c1c, in the web app (German): „Feedback & Ideen“, „An Snacklist Support schreiben“ with „Bildschirmfoto hinzufügen“, a note sent and shown as „Gesendet“, and an idea with its +1 and the line „Ideen schreibt Snacklist Support.“ under the ideas. Earlier: 19 November 2026, code version af0287cf, the same without ideas; 18 November 2026, code version 0ca5dcc9, in the web app (German and English): the „Feedback & Ideen“ row and a screenshot added from More with its note „Zeigt alles, was auf dem Bildschirm war …“. The reply count, ideas and the note's page: 16 November 2026, code version c2183ca6. „Verdecken“ / "Cover": 17 November 2026, in the web app (German and English), the covered rows checked pixel by pixel in the stored picture. Shake by the app's automatic tests only. That all of this is what every user now has: checked in the code, 19 November 2026, code version af0287cf.

## The More tab, help and legal pages

> **Private Market mobile preview.** Tab labels stay in place while one filled selection slides between them. Reduced motion switches it instantly, and large text remains usable. Verified on 27 December 2026 at local commit `976fcaa031e1` (app library tree `2b9f16dc65c3`).

> **Market.** A guide link and the store button on a required update are reachable by keyboard. [Check the flow](more-help.md). Last verified in Flutter tests on 21 December 2026 at local commit `653fd981`.

**Market.** Account, Usage data, Notifications & Reminders and Tips now carry the shopper’s list colour. A wide window keeps the menu alongside the selected page. Last verified on 21 December 2026 at local commit `fc0e2722` in Flutter personal settings tests and the Tips page code.

> **Market.** Choose Integrations & Access for the short OAuth guide, a copyable setup prompt (Copy setup instructions / Anleitung kopieren) and connected apps; keys stay under Advanced. Use Settings for your own colours, appearance and language. On wide screens the menu stays visible while you check a setting. Last verified locally on 26 December 2026 against `82fbe761` with the pilot changes (app tree `561694f23cda`).

> **List access.** Open a list’s menu to share it, manage members, set its voice default or leave. There is no separate household to set up in More.
>
> **Earlier verification.** 19 December 2026, code version 74f0b85f, switcher tests and web navigation.

**What it does.** The app has two tabs, „Liste“ and „Mehr“ (EN “List” and “More”). On phones the tab bar floats at the bottom of the screen.

**How to get there.**
1. Tap „Mehr“ (EN: "More") in the pill at the bottom (on wide screens: the rail on the left).
2. Pick an entry, e.g. „Hilfe & Kontakt“ (EN: "Help & contact"), „Nutzungsdaten“ (EN: "Usage data"), „Abmelden“ (EN: "Sign out").
3. Imprint, privacy policy, terms and licenses: scroll down below „Hilfe & Kontakt“ and tap „Impressum“ (EN: "Imprint"), „Datenschutzerklärung“ (EN: "Privacy policy"), „Nutzungsbedingungen“ (EN: "Terms of Use") or „Lizenzen“ (EN: "Licenses"); in the iPhone app also „Lizenzvertrag von Apple (EULA)“ (EN: "Apple’s License Agreement (EULA)").
4. Help page on the web: snacklist.app/support (EN: snacklist.app/en/support), with support@snacklist.app and answers to common questions.
5. Guides on snacklist.app: Siri Shortcut in German (the English page says it is German-only for now), Alexa skill in German and English („Snacklist per Alexa: Skill einrichten“, EN "Snacklist with Alexa: set up the skill"), and „Snacklist mit Claude verbinden“ (EN "Connect Snacklist to Claude"), in German and English. The app has no guides section, but a link to a guide opens the guide inside the installed app (see "Links into the app").

**Mobile updates.** On phone builds with the update check, More shows “New version available” (DE „Neue Version da“) when an update has reached both stores. “Update” opens the store. “Later” dismisses the notice. Once a newer release has been public for 90 full days, the app asks you to update to keep using your lists. The request waits if you are offline or have list edits to sync. If Snacklist pauses the update requirement, retrying lets you continue with your current version.

**Last verified for mobile updates.** 21 December 2026 with mobile code from 070d924a. Flutter tests read the regular and paused policies from local production builds of the site.

**Never claim.**
- „Verlauf“ or „Einkauf starten“ in the app today: both are switched off for everyone.
- A guides section inside the app, a help chat or an in-app browser.
- That the Siri guide exists in English beyond the German-only notice.
- A sign-out from anywhere but More for someone on a list. Before that, the usage-data question, the welcome, name and waiting screens and the guided start's exit question have a sign-out of their own, and every sign-out opens the start screen.
- That signing out is marked as a warning or a dangerous step: it looks like any other row.
- That the browser prompts for a mobile update or the app installs an update for you.
- That you invite people or rename a list under More. Open the list menu instead.
- That „Rechtliches“ (EN: "Legal") is a page of its own or a heading on More: its entries are plain rows on More, in a group without a heading like every other group.
- That the terms row opens Apple's terms or the help page: since 24 November 2026 it opens Snacklist's own terms of use on every device. Or an Apple license row on Android or in the browser: it is in the iPhone app only.

**Last verified.** 19 December 2026 on dc92bf76 for the update and retry on the Android API 34 emulator, iOS 26.5 simulator and Flutter test suite. 29 November 2026, code version 87c80432, in the web app (German and English): Mehr's rows with „Integrationen & Zugänge“, the help and legal links, and the notifications page with only the name switch; the same page in a test build with all notifications switched on. Earlier: 28 November 2026, before it reached the main code (widget tests, goldens, and the web build driven in German and English): the row „Integrationen & Zugänge“ / "Integrations & Access". Earlier: 28 November 2026, code version 15145842, in the web app (German and English): Mehr's rows in order with „Benachrichtigungen & Erinnerungen“ right after „Einstellungen“, its page with only the name switch, the help and legal links and the version line; the same in a test build with all notifications switched on. Earlier: 27 November 2026, code version 72516831, in the web app (German and English): Mehr's rows in order with no „Mitteilungen“ (before it came for everyone), the help and legal links and the version line; in a test build with notifications on, „Mitteilungen“ right after „Einstellungen“. Earlier: 26 November 2026, in the app's automatic tests (not driven): no visible title on More, phone and wide layout, and the screen reader's „Mehr“. Earlier: 26 November 2026, code version e6697500, in the web app (German and English): Mehr's rows in order, the help and legal links, and the version line. Earlier: 25 November 2026, code version 448caf1d, in the web app (German and English): Mehr from „Konto“ to „Abmelden“ in the order above, no Apple license row in the browser, „Hilfe & Kontakt“, „Impressum“, „Datenschutzerklärung“ and „Nutzungsbedingungen“ each opening its snacklist.app page (the terms: snacklist.app/nutzungsbedingungen, EN snacklist.app/en/terms), and „Version 1.0.0 (1)“ at the bottom. Earlier: 24 November 2026, code version 8290425e, in the web app (German): two tabs, „Liste“ and „Mehr“, and Mehr from „Konto“ to „Abmelden“ in the order above. Earlier: 23 November 2026, code version d023441d, in the web app (German): two tabs, and „Mehr“ in this order: Konto, Zugänge, Einstellungen, Nutzungsdaten, Tipps, Feedback & Ideen, Hilfe & Kontakt, the legal rows, Abmelden. 22 November 2026, before it reached the main code, in the web app (German and English): two tabs, „Liste“ and „Mehr“, and no „Einkauf starten“ on „Mehr“. 19 November 2026, code version af0287cf, in the web app (German): the three tabs and every row of „Mehr“ in order, with no household or invite row. Earlier: 16 November 2026, code version c2183ca6, in the web app (German).

## Rating Snacklist in the store

**What it does.** In the iPhone and Android apps, More has the row „Snacklist bewerten“ (EN: "Rate Snacklist"). It opens Snacklist's page in the App Store or on Google Play, where people can leave a rating. Once Snacklist is in the public stores, the app may also ask for a rating with the phone's own rating window: only right after the last item of a list with at least three items is ticked off, after a few quiet seconds (with trip mode, which is switched off for everyone since 22 November 2026, the question „Kaufst du gerade ein?“ comes first: after „Nein, nur abgehakt“ the few quiet seconds start again, and while a shopping trip runs nothing asks until it is ended), and only for people who have used Snacklist for at least a week, on several days, without trouble (no failed sync, no error) lately. It asks at most twice a year, at least six months apart, not within two weeks of a feedback note about a bug, and not again in that session when someone put an item back onto the list they had just emptied. Snacklist asks no question of its own first and shows no extra text. With trip mode (switched off), the window would instead come after leaving a finished trip's summary (everything planned bought), never while a trip runs.

**How to get there.**
1. Tap „Mehr“ (EN: "More").
2. Tap „Snacklist bewerten“ (EN: "Rate Snacklist").

**Never claim.**
- That Snacklist asks "Do you like Snacklist?" or offers anything for a rating.
- That the rating window appears at a set time or for everyone: the phone decides whether to show it.
- The rating window in the beta (TestFlight, Google Play testing) or in the browser: it does not appear there.
- The rate row in the browser version: it is in the iPhone and Android apps only.

**Unverified.** The rating window on a real phone (no phone was available), and the store page opening on a real phone.

**Last verified.** 29 November 2026, code version 1c480ef6, in the web app (German): no „Snacklist bewerten“ in the browser, and an emptied list counted as one trip. Earlier: 28 November 2026, code version 15145842, in the web app (German): no „Snacklist bewerten“ in the browser, and an emptied list counted as one trip. Earlier: 27 November 2026, code version 72516831, in the web app (German): no „Snacklist bewerten“ row on the web, a whole list ticked off counted as one shopping trip, a put-back taking it off again, a short offline spell not counted as a failure and a long one counted. Earlier: 26 November 2026, code version e6697500, in the web app (German): no „Snacklist bewerten“ row on the web, a whole list ticked off counted as one shopping trip, an item put back right after taking that trip off the count again, a short offline spell not counted as a failure and a long one counted. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): no „Snacklist bewerten“ row on the web, and a whole list ticked off counted as one shopping trip. Earlier: 24 November 2026, code version 8290425e, in the web app (German): no „Snacklist bewerten“ row on the web, one shop counted once, a short offline spell not counted as a failure and a long one counted. Earlier: 23 November 2026, code version d023441d, in the web app (German): no rating row, and a whole list ticked off counting one finished shop. 22 November 2026, before it reached the main code, in the code: with trip mode switched off no question follows the last tick, so nothing takes the rating moment. 22 November 2026, code version 746d8d09, in the web app (German and English): the whole list ticked off counted as one trip, the question coming only after the first tick; in the code: while the question rests after a no, nothing takes the rating moment. 21 November 2026, code version 01119769, in the web app (German): no rating row on the web, a whole list ticked off with the question answered „Nein, nur abgehakt“ each time counted as one trip; that the question takes the rating moment while the switch is off was read in the code. 20 November 2026, code version 40f39984, in the app's tests and, with the switch on for a test build, in the web app (German): no ask while the trip question is up and one 3 seconds after „Nein, nur abgehakt“, none mid-trip or on the summary and one after „Fertig“, none after „Zurücknehmen“, and a household switch holding asks back (the web app cannot show the store's window, so the asks were read from the app's own log). Earlier: 19 November 2026, code version af0287cf, in the web app (German): no rating row on the web, and a whole list ticked off counted as one trip, with the question after each tick answered „Nein, nur abgehakt“. Earlier: 18 November 2026, code version 0ca5dcc9, in the web app; the store's rating dialog needs a store install and was not checked.

## Account: data export and deletion

**Local check.** Copying the email address confirms success only when the device accepts it. A failed copy can be retried on Account. In the private Market preview the deletion dialog keeps your colours, including from the welcome screen. If your account has Premium, you still need to acknowledge what happens to it and type the confirmation word. A user who has not joined a list yet is told there is no shared list data. Last verified on 23 December 2026 at local commit `35dafbe9` in the web app (German) for the welcome deletion dialog, and on 21 December 2026 at local commit `fc0e2722` in Flutter widgets with simulated clipboard and account services.

> **List access.** Before you delete your account, the dialog names each list other members keep and each list deleted because you are its only member. In your data export, `list_access` contains your list memberships, voice defaults, refresh time, outstanding invitations and connected apps’ list permissions. An invitation omits the other shopper’s account ID.
>
> **Earlier verification.** 19 December 2026, code version 74f0b85f, account dialog and database export tests.

**What it does.** The Konto page shows the user's name („Dein Name“, EN "Your name"; a tap changes it) and the signed-in email address with a copy button („Kopiert“, EN "Copied"). Every user can download a copy of their data as a JSON file and delete their account for good. Before deleting, the app says what happens to each of the user's lists: one stays for the others (the user's items remain, without their name), or, where the user is the last member, it is deleted with its history, categories and stores. A user who is not on a list yet hears „Du bist auf keiner Liste, geteilte Daten gibt es nicht.“ (EN: "You're not on a list, so there's no shared data."). A user who has Snacklist Premium on their own account (bought for life, yearly, or a free unlock such as the beta thanks) is told first that Premium belongs to their account and ends when they delete it, and that a yearly subscription keeps being billed by Apple or Google until they cancel it in the App Store or on Google Play. While their yearly subscription renews, a button „Abo verwalten“ (EN: "Manage subscription") opens the store's subscription settings. A link asks Apple or Google for a refund, and they tick a box before deleting. A legacy list unlock alone does not bring up this warning. If the user owned a list that stays, ownership passes to another member (the app does not say so). The user confirms by typing a word. Single data can also be removed without deleting the account: an item from the list (with a screen reader's „Löschen“ action; a tap only ticks it off into „Zuletzt verwendet“), an access key or connected app on „Integrationen & Zugänge“ (EN: "Integrations & Access"), and usage data by switching it off.

**How to get there.**
1. Open „Mehr“ (EN: "More").
2. Tap „Konto“ (EN “Account”), the first row.
3. Tap „Meine Daten exportieren“ (EN: "Export my data"; under it „Alles, was über dich gespeichert ist“, EN "Everything stored about you") for the copy, or „Konto löschen“ (EN: "Delete account"), type LÖSCHEN (EN: DELETE) and tap „Endgültig löschen“ (EN: "Delete for good").
4. Without the app: app.snacklist.app/konto-loeschen.html explains all steps; single data is at app.snacklist.app/konto-loeschen.html#einzelne-daten under „Einzelne Daten löschen, ohne das Konto zu löschen“.

**Never claim.**
- History entries or „Zuletzt verwendet“ entries can be deleted one by one in the app (they cannot; history goes with the list, single entries on request by email to support@snacklist.app).
- Deletion can be undone, or happens later (it is immediate and final).
- Backups or logs vanish at once (backups are kept up to 90 days, logs 1 day, per the deletion page).
- That deleting the account archives the list or keeps Snacklist Premium: the user's own Premium ends with the account, the last member's list is deleted. Premium is not refunded automatically; the app warns about this.
- That deleting the account cancels a yearly subscription: it does not; Apple or Google keep billing until the user cancels it in the store.
- That Premium belongs to a list or ends when you leave one.

**Unverified.** Apple sign-in revocation on iPhone (no iOS surface to test).

**Last verified.** 29 November 2026, code version 87c80432, in the web app (German): the Konto page and the deletion dialog with and without the Premium warning. Earlier: 28 November 2026, before it reached the main code (widget tests, goldens, and the web build driven in German and English): the export row's shorter text „Alles, was über dich gespeichert ist“. Earlier: 28 November 2026, code version 15145842, in the web app (German): the Konto page's e-mail copy button, and the deletion dialog with and without the Premium warning. Earlier: 27 November 2026, code version 72516831, in the web app (German): the Konto page's e-mail copy button, and the deletion dialog without the Premium warning (cancelled). Earlier: 26 November 2026, code version e6697500, in the web app (German): the Konto page's e-mail copy button, and the deletion dialog without the Premium warning (cancelled). Earlier: 25 November 2026, code version 448caf1d, in the web app (German): the Konto page's e-mail copy button, and the deletion dialog without the Premium warning (cancelled). Earlier: 24 November 2026, in the code and the app's tests: the deletion dialog says „deine Zugriffsschlüssel“ / "access keys" (German and English). Earlier: 24 November 2026, code version 8290425e, in the web app (German): the Konto page's e-mail copy button. Earlier: 23 November 2026, code version d023441d, in the web app (German): the Konto page's email copy button and the deletion dialog. 22 November 2026, code version 6616ee7b plus a change before it reached the main code, in the web app (German and English): the Premium warning for an account with its own Premium (a free unlock, and a renewing yearly subscription with „Abo verwalten“), and no warning for a household's Premium alone; nothing was deleted. Earlier: 19 November 2026, code version af0287cf, in the web app (German): the Konto page's e-mail and its copy button. Earlier: 18 November 2026, code version 0ca5dcc9, in the web app (German and English), including the export's contents. 19 November 2026, code version af0287cf, in the web app (German): deleting an account without Premium; the name row and the row order checked in the code.

# Connections and Premium

## AI assistants and access keys

> **Market.** Eligible Premium shoppers see a copyable prompt and localized paste instructions first. The closed manual setup row opens three optional steps; its ChatGPT link appears only when available. Existing keys and connected apps remain accessible. The separate first-trip experience stays off. Verified on 27 December 2026 at local commit `976fcaa031e1` (app library tree `2b9f16dc65c3`).

> **Market.** The advanced section shows the server addresses and key permissions in the chosen appearance. Existing keys can still be revoked when new API keys are unavailable. Last verified in Flutter on 26 December 2026 at `6ae6d2c7`.

> **Assistant tools.** An assistant can read a list in walking order with counts by store, add or edit up to 100 items at once, check them off, restore them and remove them. It can move items together or change the walking order. Similar items stay separate until the shopper asks to merge them.
>
> **Earlier verification.** 23 December 2026, rebased onto main 7555d046. Earlier: 20 December 2026, local changes based on bdfedd48, consent, creating a private list with 100 items, adding another 100 and retrying both calls on a 358 px release web build.

The permission page for older clients and the screens to create and revoke access keys now follow your chosen appearance. Last verified in the private Market pilot on 21 December 2026 at `5d21b541`.

**Local check.** Copying an address or key confirms success only once the device accepts it. In the private Market assistant setup a failed copy offers manual selection of the server address. Copying an address does not connect an assistant. Last verified on 21 December 2026 at local commit `fc0e2722` by reviewing the copy behaviour in the app code and the large-text key dialogs in Flutter tests.

> **Assistant permissions.** Keep this out of published copy. Ordinary independent-list approvals cover one specific list. With the independent-list tools enabled (server switch `app_switches.mcp_lists`), **List access** / **Listenzugriff** lets the shopper choose one or more lists. **Create private lists** / **Private Listen erstellen** is unchecked initially. Check it to let this connection create private lists and use those too. Leave it off to share just the chosen lists. Even checking every individual list excludes later lists. Only **All current and future lists** / **Alle jetzigen und künftigen Listen** includes shared lists the shopper joins later. List creation is included in that choice.
>
> **Review access** / **Zugriff prüfen** names the assistant, the selected lists, the requested abilities and the data the provider will receive. Only **Allow** / **Erlauben** connects it. **More → Integrations & Access** shows the scope and list names. Disconnect and reconnect to change them. Disconnecting leaves the lists and groceries in place. Earlier approvals and personal keys gain no new lists. A purchase never authorizes an assistant.
>
> **Market.** Personal Premium shoppers can open an available assistant listing or copy setup instructions to their preferred compatible chat. They still need to sign in and review access. Copying instructions never grants access. For selected lists, creating private lists requires a separate opt-in. Last verified locally on 26 December 2026 against `82fbe761` with the pilot changes (app tree `561694f23cda`).
>
> **Earlier verification.** 23 December 2026: **Create private lists** starts unchecked on the list-access page (German and English Flutter tests). Earlier: 21 December 2026 at local commit `4046463e` with all seven choices in English and German Flutter tests. List selection and approval no longer overlap when moving between them. Also checked approval and revocation against an isolated compatible MCP server before the setup copy change. The server changes are separate.

**What it does.** An AI assistant that supports MCP can do what the consent page „Zugriff erlauben?“ says while assistants cannot manage lists and stores: „Einträge deiner Einkaufsliste lesen. Kann auch Einträge hinzufügen, ändern, abhaken und löschen.“ (EN: "Read your shopping list. Can also add, change, tick off and remove items."). On a list sorted by shopping trips (being tested, not for everyone yet), it can also put an item next to another („die Eier hinter das Mehl“) and set the order of a whole store, and it reads the list store by store in that order. Its ticks never count as a shopping trip. It can also change an item (its name, amount, brand, details or list), put ticked items back on the list, look up a single item and merge two entries into one, like „Zusammenführen“ in the app: when it adds something similar to what is already on the list („Karotten“ next to „Möhren“), it says so, and merges the two only if the user asks; the amounts then add up. A removed item is gone like one deleted in the app: Snacklist still remembers its category and store for the next time. It can also tell usual purchases on that list (ranked like the suggestions in the app, starting with a few letters if asked) and what was ticked off lately, like „Zuletzt verwendet“ in the app. The user connects it by signing in when the assistant asks (a page „Zugriff erlauben?“ with „Erlauben“ and „Ablehnen“) or with an access key („Zugriffsschlüssel“, EN: "access key") made in the app under „MCP-Server“, which is shown once. After „Erlauben“ the page shows „Verbunden“ and „Fertig, du kannst zu <Assistent> zurückkehren.“ with the assistant's own name (EN: "Connected", "Done, you can return to <assistant>.") while the assistant finishes connecting (this can take about 10 seconds). Asked what's on the list, the assistant also gets how many items are open on the whole list and how many were ticked in the last 24 hours. An amount written before or after the item, like „2 Gurken“ or „Gurken 3“, becomes the amount; numbers that belong to the name stay in it („Windeln Größe 4“, „Büroklammern 100“). In the app the user sees the addresses, the keys and the connected assistants, and can revoke or disconnect any of them at once. Each connected assistant shows where it was approved, like „Chrome · macOS“, when it was connected and when it was last active; a tap on it explains in plain words what it may do, with the button to disconnect it. The page has two sections, „MCP-Server“ (EN: "MCP server") for assistants and „API“ for the user's own scripts. The key heading names the list where the key works. An assistant can work only with lists covered by the permission the user grants. Assistants on the newest version of the connection standard for AI assistants (MCP, version of 28 July 2026) connect the same way and need no setup either: the consent page shows the name the assistant publishes for itself. Since 24 November 2026 it needs Snacklist Premium of the user's own account (see the first "Never claim" line below). Setup guide: snacklist.app/de/anleitungen/claude (EN /en/guides/claude).

**How to get there.**
1. Open „Mehr“ (EN: "More") and tap „Integrationen & Zugänge“ (EN: "Integrations & Access").
2. Copy the server address under „MCP-Server“ (EN: "MCP server"): https://mcp.snacklist.app.
3. In the assistant, add a connector with that address and sign in, or tap „Zugriffsschlüssel erstellen“ (EN: "Create access key"), name it and copy the key once („Kopieren“). Such a key may always read and change the list.
4. To end access: the bin icon „<Name> widerrufen“ (EN: "Revoke <name>") then „Widerrufen“, or „<App> trennen“ (EN: "Disconnect <app>") then „Trennen“.

**Never claim.**
- That it works without Snacklist Premium. Since 24 November 2026 an assistant needs Premium of the user's own account (a legacy list unlock or another member's plan does not count; testers keep their access). Someone without it sees on „Integrationen & Zugänge“ a card „Teil von Snacklist Premium“ (EN "Part of Snacklist Premium") saying the connections stay saved and work again once they have Premium, and „Pausiert: braucht Snacklist Premium“ under each key and connected app (not under Amazon Alexa, which stays free); an assistant tells them „Dafür brauchst du einen anderen Snacklist-Tarif. Infos: …“ with a link to the guide „KI-Assistenten und dein Snacklist-Tarif“ (neutral by design: no plan name, price or call to action). Don't announce this in store texts or the changelog before the 1 December 2026 publish, and never write that Premium can be bought yet.
- That the assistant sees more than the list (it reads and changes the shopping list's items only).
- That the assistant tidies up or merges entries by itself. It merges, removes or changes an entry only when asked.
- That an assistant can make or rename lists or stores, or change a store's aisle order. That is built but switched off until the privacy policy names it. Through the API (with a key that may write) scripts can do it already.
- That a key can be viewed again after creation (shown once).
- That Snacklist knows where an assistant is used or tracks its location: it only keeps the browser and system name of the page where the user approved it (gone once disconnected); „Zuletzt aktiv“ is the day the assistant last signed in or refreshed its sign-in, not of every request.
- That an assistant can send unlimited requests. Each user has 20 at once, refilled at one a second, and 1,000 a day per account, shared by all their assistants and the API; beyond that the assistant is told to try again a little later.
- That ended keys are deleted at once (the record stays 30 days, then a daily clean-up deletes it; the key itself stops working immediately).
- Any specific assistant as officially supported or tested. The line under the MCP address stays „Für KI-Assistenten“ (EN "For AI assistants"). A further line may name Claude and ChatGPT together only while ChatGPT's row in docs/store/BRAND_LIVE.md is Live=yes and the server switch for the Claude line is on (docs/store/BRAND_LIVE.md, "The in-app Claude line"), in the wording the allowlist lists. Claude's row is yes for that in-app line only. That switch is off, so the line is not on screen. The landing card may name ChatGPT only while that row is Live=yes. Claude stays off the landing page, store listings, the paywall and marketing until Anthropic's written OK.
- That the well-known assistants already use the newest protocol version with Snacklist (today they connect the established way; both ways lead to the same page „Zugriff erlauben?“).

**Unverified.** The assistants' own connector screens. Putting an item next to another, a store's order and the store-by-store reading are checked only in automatic tests against a local database (22 November 2026), not yet with an assistant.

**For assistants finding Snacklist on the web.** snacklist.app has https://snacklist.app/llms.txt, a list for AI assistants of every guide, help and legal page with the MCP server's address, and every page also as plain text at its address plus „.md“. For example, https://snacklist.app/en/guides/claude.md is the Claude guide as plain text. Never claim the site is in search engines yet: it is hidden from them until launch.

**The address in a browser.** Someone who opens https://mcp.snacklist.app in a browser gets a short page in German or English (by the browser's language): „Hier sprechen KI-Assistenten mit deiner Snacklist.“ (EN "This is where AI assistants talk to your Snacklist."), a note that the address is for AI assistants that support MCP, not for the browser, the address with a copy button, and links to the guides and snacklist.app. It names no assistant. Never claim it does anything itself: it only explains the address. Live on mcp.snacklist.app (checked 2026-11-07); assistants still connect at the same address.

**The Snacklist API.** On for everyone since 21 November 2026. „Integrationen & Zugänge“ shows the API's address with „Für eigene Skripte und Automationen“ (EN "For your own scripts and automations") and a link „API-Dokumentation“ in the section „API“; keys come from „API-Schlüssel erstellen“ (EN "Create API key"): the user names the key, picks „Nur lesen“ or „Lesen und schreiben“ (EN "Read only", "Read and write") and copies it once. In the dialog „Nur lesen“ says it reads the list, categories and stores and changes nothing; „Lesen und schreiben“ says (EN) "Can also add, change, tick off and remove items, create and rename lists and stores, and set the order in a store."; German „Kann auch Einträge hinzufügen, ändern, abhaken und löschen, Listen und Läden anlegen und umbenennen und die Reihenfolge in einem Laden festlegen.“ The OAuth consent line (and a connected app's details) names lists and stores only once Snacklist lets assistants manage lists and stores; until then it ends after „löschen“ / "remove items". After „Einträge deiner Einkaufsliste lesen.“ it otherwise says the same (last verified: 22 November 2026). For independent lists, each API key works only on the list it was created for. A read-only key can read that list, including its items, categories, stores, usual purchases and recently ticked items. It changes nothing. A read-and-write key can also add, edit, tick off and remove items, add and rename stores and set the aisle order in a store. It can rename the list only if the person who created the key is its owner or an admin. Neither key can create another independent list, delete a list or change the order of lists in the app. The API’s create and reorder options apply only to lists that still share a legacy household. The address the page shows and copies is https://api.snacklist.app/v1 (since 25 November 2026). Never claim the API works without Snacklist Premium: since 24 November 2026 it needs Premium of the user's own account, as AI assistants do.

**Keys for assistants, the API and Siri.** Since 23 November 2026 any key works for AI assistants over MCP, for the Snacklist API and for a Siri Shortcut, and tokens made before work on the API too. Since the change of 29 November 2026 the page lists them in two sections again: „MCP-Server“ with the keys made by „Zugriffsschlüssel erstellen“ (EN "Create access key") and „API“ with the keys made by „API-Schlüssel erstellen“ (EN "Create API key"; the user picks „Nur lesen“ or „Lesen und schreiben“, EN "Read only", "Read and write", and the list shows it). Keys made before in the one list „Zugriffsschlüssel“ show under „API“ with what they may do. Since the legal review's follow-up to that change, „Zugriffsschlüssel erstellen“ asks the same question, „Nur lesen“ first: a key that may read and write is listed under „MCP-Server“, a read-only one under „API“ (where every read-only key is listed); both work for assistants. The app shows the new key once. If copying fails, retry before closing the dialog. A read-only key lets an assistant read the list, and a change gets the answer that the key may only read. At most 20 keys per person, both kinds together; beyond that either button says „Höchstens 20 aktive Zugriffsschlüssel. Widerrufe erst einen.“ (EN "At most 20 active access keys. Revoke one first."). Connected apps (signing in from the assistant) and Siri on the iPhone stay as they are. Never write „Zugriffstoken“, „Token erstellen“ or „Schlüssel erstellen“ for today's app, nor that one list holds every key. Last verified: 29 November 2026, before it reached the main code (the app's automatic tests; the read-only key in the web app). Earlier: 28 November 2026, before it reached the main code. Earlier: 24 November 2026, code version 8290425e, in the web app (German and English), in the one-list layout, with a read-only key refused on writes over MCP and the API. Earlier: 22 November 2026, before it reached the main code, with the one-key version switched on, and over HTTP on a local server.

**Last verified.** 17 December 2026, before it reached the main code (widget tests, German and English): Claude's row is yes for the in-app line only, the server switch stays off, and Integrationen & Zugänge keeps the Claude line off. It shows the line only when a test sets the server switch on. Earlier: 16 December 2026, before it reached the main code (widget tests, German and English): Integrationen & Zugänge keeps the Claude line off, and shows it only when a test sets the server switch on. Earlier the same day, before it reached the main code (widget tests): a browser sign-in that has just expired still opens „Zugriff erlauben?“, and one that cannot be refreshed opens the start screen, and signing in again returns. Earlier: 29 November 2026, code version 87c80432, in the web app (German and English): „Integrationen & Zugänge“ with „MCP-Server“ and „API“, the household line in each, the Premium card and „Pausiert“ while assistants are locked, keys made under both sections, the shared cap of 20, an assistant's sign-in with the consent page, and keys on the API. Earlier: 28 November 2026, before it reached the main code (widget tests, goldens, and the web build driven in German and English): „Integrationen & Zugänge“ with the sections „MCP-Server“ and „API“, the household line in each, the shared cap of 20 on both create buttons, and no Premium line in the API section. Earlier: 28 November 2026, code version 15145842, in the web app (German and English): Zugänge with the Premium card and „Pausiert“, the one list of access keys, an assistant's sign-in with the consent page, and keys on the API. Earlier: 27 November 2026, code version 72516831, in the web app (German and English): Zugänge for someone without Premium of their own, with the card „Teil von Snacklist Premium“ and „Pausiert“, the consent page for Claude, one list of „Zugriffsschlüssel“ with a read-only key refused for changes, lists and stores made through the API. Earlier: 26 November 2026, code version e6697500, in the web app (German and English): Zugänge for someone without Premium of their own, with the card „Teil von Snacklist Premium“ and „Pausiert“ under the connected app, a connected app's details, the consent page for Claude, one list of „Zugriffsschlüssel“ with a read-only key refused for changes, and lists and stores made through the API (for an account the requirement does not apply to). Earlier: 25 November 2026, code version 448caf1d, in the web app (German and English): Zugänge with one list of „Zugriffsschlüssel“, a connected app's details, the consent page for Claude, a read-only key refused for changes, and lists and stores made through the API. Earlier: 24 November 2026, code version a59c68b0a, in the users' web build (German and English): the consent text with the lists and stores switch off, quoted above character for character. Earlier: 24 November 2026, code version 8290425e, in the web app (German and English): Zugänge with one list of „Zugriffsschlüssel“, a connected app's row and details, the consent page for an assistant on the newest connection standard, 17 tools each with its hints, and a read-only key refused on writes. Earlier: 24 November 2026, code version d9be321f2, on production (German and English browsers, signed out then signed in through the real mcp.snacklist.app link): the page „Zugriff erlauben?“ / "Allow access?" with the switch off says only that the assistant can add, change, tick off and remove items, buttons „Ablehnen“ / „Erlauben“ and "Deny" / "Allow". Earlier: 23 November 2026, code version d023441d, in the web app (German): a connected app's details, an assistant signing in through the consent page, the API making a list and a store; on a local server: 17 tools for an assistant. The single access key with its switch on (German). 22 November 2026, code version 746d8d09: in the web app (German and English), Zugänge with the hint that points at the API section and a connected app's details; on a local server, through the API a list and a store made, the store's aisle order set, items added and one ticked, and the app showing them; an AI assistant's 15 tools (list and store changes not offered), its list and what is due. 21 November 2026, before it reached the main code, on a local server: what an assistant can change, remove, put back, look up and merge, and the request limit (60 calls at once with one token, 20 answered, the rest refused with a wait time). 19 November 2026, code version af0287cf, in the web app (German): the rest.

## Siri

The iPhone app requests Siri access after the signed-in tabs first appear if the user has yet to answer. Opening onboarding or saving credentials does not trigger the question. Flutter channel timing verified on 2 January 2027 at `010e6de3`. The iOS prompt still needs device verification.

> **Market.** In Lists, use the menu beside a list to set it as the default for voice requests and shopping reminders. The open shopping list stays the same. The Siri examples are available in English and German in one sheet. Last verified in Flutter on 26 December 2026 at `46124b7b`.

> **Independent lists.** „Als Standardliste festlegen“ / “Set as default list” chooses where an unnamed request goes. You can name another list, for example “Add milk to Groceries”. A missing or ambiguous destination adds nothing. If you lose your default, unnamed requests pause. Siri may transcribe the app name as „Snackliste“. A list with that exact name takes precedence. Otherwise the app name alone leaves the destination unchanged.
>
> **Last verified** 27 December 2026 on 43e67531 with German and English voice endpoint tests and the German Chromium test. No device audio was used.

**What it does.** On an iPhone the user can add things to the Snacklist by voice: they say a sentence like „Milch, zwei Gurken und Klopapier“, Snacklist splits it into items, files each under a category and Siri reads back „Hinzugefügt: Milch, 2 Gurken, Klopapier.“ What is open already Siri names instead („Schon auf der Liste: Milch.“). When the user says just „Butter“ and „Butter Weihenstephan“ (a brand) or „Bio Butter“ is open, Siri without setup asks whether to add another Butter; the Shortcut adds nothing and says Butter Weihenstephan is already on the list. Another kind of the item, like „Butter gesalzen“ or „Milch laktosefrei“, is a different product: plain „Butter“ is added. Snacklist never changes or merges the open item. An amount said after the item counts too, as a word or digits: „Möhren zwei“ adds 2 Möhren, „Eier dreißig“ 30 Eier. A product name that starts with a number stays whole: „Drei Glocken Nudeln“ is one item. Today this works with a Shortcut the user sets up once (about five minutes), voice-tested in German and English on 3 December 2026. On iPhone with iOS 17 or newer, Siri also understands the shortcut phrases "Snacklist add" (it then asks for the item), "Snacklist what's on the list" and "Open my Snacklist", and the German „Snacklist, füge etwas hinzu“, „Snacklist, was steht drauf“ and „Öffne meine Snacklist“. The natural phrases "Add to Snacklist", "Add milk to Snacklist", "What's on my Snacklist?" and "Show my Snacklist", and the German „Füge etwas zu Snacklist hinzu“, „Füge Milch zu Snacklist hinzu“, „Was steht auf meiner Snacklist?“ and „Zeig meine Snacklist“, and their synonyms in `app/ios/Runner/AppShortcuts.xcstrings` on build 1652 (commit 73670072, ships as 1.0.2), were voice-tested by Peter in German and English on 3 December 2026, but may be named only once 1.0.2 is live in the App Store, confirmed by Snacklist Ops' read-back. No text promises them before that. The first time, iOS asks whether you want to use Snacklist with Siri. Tap Allow (German „Möchtest du „Snacklist“ mit Siri benutzen?“, Erlauben). On "Add X to Snacklist" (and the German item phrases), iOS may show a Snacklist-or-Notes card the user has to tap. If the default list is gone, name a list or choose a new default. A Shortcut stops working when its person leaves the list it was set up in.

**Named lists.** A sentence may name one of the shopper's lists: „Luftballons zur Geburtstag Liste“ puts Luftballons on Geburtstag and answers „Hinzugefügt zur Liste Geburtstag: Luftballons.“ (EN "balloons to the Birthday list" → "Added balloons to the Birthday list in Snacklist."). Without a list name, Siri uses the shopper’s default. Choose „Als Standardliste festlegen“ / “Set as default list” in the list menu. If that list is removed, name a list or set a new default. Don't claim a dedicated Siri phrase for lists: the list is said in the sentence.

**How to get there.**
1. Open „Mehr“ (EN: "More") → „Integrationen & Zugänge“ (EN: "Integrations & Access") → „Zugriffsschlüssel erstellen“ (EN: "Create access key") under „MCP-Server“, name it Siri, copy the key once. Such a key may read and write; a read-only API key can't add anything.
2. In Apple's Shortcuts app build a shortcut called „Einkaufsliste“ (dictate text, send to Snacklist, speak the answer). The step-by-step guide is on snacklist.app: „Snacklist per Siri: Kurzbefehl einrichten“ (EN: "Snacklist with Siri").
3. Say „Hey Siri, Einkaufsliste“, then the items.

**Never claim.**
- That Siri needs no first tap, or that the natural phrases ("Add to Snacklist", "Add milk to Snacklist", "What's on my Snacklist?", "Show my Snacklist", „Füge etwas zu Snacklist hinzu“, „Füge Milch zu Snacklist hinzu“, „Was steht auf meiner Snacklist?“, „Zeig meine Snacklist“, and their synonyms) may be named before 1.0.2 is live, or that "Add X to Snacklist" always goes to Snacklist without a choice. The first time, tap Allow. Those natural phrases stay on the don't-promise-yet list until the 1.0.2 build (1652 or later, with #815) is live in the App Store, confirmed by Snacklist Ops' read-back. On "Add X to Snacklist" (and the German item phrases), iOS may show a Snacklist-or-Notes card the user has to tap. Do not name phrases that are not in the phrase table on build 1652 (commit 73670072, ships as 1.0.2), and do not write „Einkaufsliste“ as a Snacklist Siri sentence: Siri gives it to Reminders.
- That Siri uses the first list in the picker or follows the list open in the app.
- That it works on Apple Watch, AirPods or CarPlay (untested), or Android, or in the browser.
- That the optional Shortcut sends `lang: 'en'` or uses the English splitter (the recipe still does not). Peter voice-tested the Shortcut in English on 3 December 2026 and it worked, so you may say it works in English.
- That it needs Premium, now or after the public launch. Siri is free for everyone and stays free, like the Alexa skill.
- That the voice microphone in the app works on the web (iOS and Android apps only).
- That Siri ticks items off, or works with the new Siri of Apple Intelligence. Neither is built.

**Unverified.** Checklist steps 6-13 of the build 1652 device list in `docs/voice/SIRI_NATURAL_PHRASES.md` section 10 were not reported step by step (locked phone, reinstall and the Turn On card, and whether "Add milk to my shopping list" stays with Reminders). On "Add X to Snacklist", iOS may show a Snacklist-or-Notes card; whether every item-named synonym does the same is unverified. Earlier phone tests, while the app was still called Hummlist (3 Nov 2026), sent „Füge … zur Hummliste hinzu“ to Reminders. Never write „Einkaufsliste“ as a Snacklist Siri sentence: Siri gives it to Reminders. On a test version of 24 November 2026 and on 1.0 build 1625 (1 December 2026), "Add milk to Snacklist" failed or needed Turn On first; that is superseded by the build 1652 tests (ships as 1.0.2). The iPhone app needs iOS 17 or newer. Also built, not tried in the 3 December voice test as a separate step: Apple's tip on Mehr → Integrationen & Zugänge (one tap opens Shortcuts). That tip does not skip Siri's Turn On card. Never write that Siri needs no tap, and never write the tip as a released setup. Apple Watch, AirPods and CarPlay stay untested.

**Last verified.** 3 December 2026: Peter voice-tested Shortcuts and native Siri in German and English on build 1652 (commit 73670072, ships as 1.0.2). The three shortcut phrases may be named today; the natural phrases (and their synonyms) in `app/ios/Runner/AppShortcuts.xcstrings` on that build stay on the don't-promise-yet list until 1.0.2 is live in the App Store, confirmed by Snacklist Ops' read-back. On 2 December 2026 on the same build, checklist steps 2-5 worked and "Add X to Snacklist" showed a Snacklist-or-Notes card. Earlier: 2 December 2026: the public Siri guides, the support answer, the changelog wording, the iPhone hint and the phrase sheet named only the three shortcut phrases, checked against the phrase table (code version b10f8927). Not driven on a phone in that change. Earlier: 29 November 2026, code version 87c80432, in the web app (German), against a local server: a key made with „Zugriffsschlüssel erstellen“ added „Gurken“ and „Klopapier“ while assistants were locked, and an assistant refused the same key. The same day, code version 1c480ef6, in the automatic tests: the Shortcut's requests (all passed). Earlier: 28 November 2026, before it reached the main code (widget tests and goldens; not yet driven in the web build): the Shortcut's key made with „Zugriffsschlüssel erstellen“ under „MCP-Server“ on „Integrationen & Zugänge“. Earlier: 28 November 2026, code version 15145842, against a local server, in the automatic tests: the Shortcut's requests add items and get the spoken answers (all passed). Earlier: 27 November 2026, code version 72516831, in the web app (German), against a local server: a key made in Zugänge added „2 Gurken, Klopapier“ while assistants were locked, and the same key was refused by an assistant. Earlier: The question whether Snacklist may be used with Siri: 26 November 2026, from the code and its tests (before it reached the main code), not on a phone. Earlier: 24 November 2026, code version 8290425e, against a local server: a read-only key refused with „Dieser Zugriffsschlüssel darf nur lesen, also wurde nichts hinzugefügt. …“, a key that may write adding „2 Gurken, Klopapier“. Earlier: 23 November 2026, code version d023441d, on a local server: „Zwei Gurken und Klopapier“ added, then „Schon auf der …“ for the second time; with more than one list the answer names the list. 19 November 2026, code version af0287cf, the server's answers on a local copy: a German and an English sentence added, a repeat answered „Schon auf der Liste“, a wrong key refused. Earlier: 19 November 2026, code version af0287cf, checked in the code (Siri itself needs an iPhone; the server's answers were last driven on 18 November 2026, code version 0ca5dcc9).

## Home Screen widget

**What it does.** See the open count on the Home Screen, check off a grocery in the app and see the count change. Tap the widget to open Snacklist. This works without Premium. The announcement hold ended on 3 December 2026.

> **Market.** The device palette follows the shopper’s choice. The widget uses the phone’s light or dark appearance. Check placement and large type on both platforms before describing sizes or controls in public copy. Last verified locally on 26 December 2026 against `82fbe761` with the pilot changes (app tree `561694f23cda`).

**How to get there.**
1. iPhone: touch and hold an empty spot on the Home Screen, „Bearbeiten“ (EN "Edit") → „Widget hinzufügen“ (EN "Add Widget") → Snacklist, pick small or medium.
2. Android: touch and hold an empty spot → „Widgets“ → Snacklist, drag it out; four columns wide shows the Add button.
3. Guides: „Snacklist auf dem Home-Bildschirm: das Widget“ (EN "Snacklist on your Home Screen: the widget").

**Never claim.**
- That pilot colours or exact layouts are already available to everyone.
- That you can tick items off in the widget (you open the app for that).
- That a partner's adds show in the widget the moment they happen (they show once Snacklist was open on your phone again).
- That it follows the app's own light/dark choice (it follows the phone's).
- That it works on the web, Apple Watch, the Lock Screen or StandBy.
- That it needs Premium (it does not).

**Unverified.** On Android, the 4-column size with its store names and Add button, the look in light and dark mode, English, airplane mode, signing out, and the Add button's tap. iPhone (Peter's own test is not recorded in this file). Other Android phones than the two below.

**Last verified.** 3 December 2026, code version 7ac1c604 (the widget code is the same as in 1.0.1), on two real Android phones in Firebase Test Lab (a Pixel 8a with Android 14 and a Pixel 6a with Android 12L, German), signed in with a synthetic test account that has no Premium: the widget can be added from the app (the launcher's "add widget" question), shows the number of open items (8 „offen“, the same as the server), goes to 9 after adding an item in the app and back to 8 after ticking it there, and a tap on the widget opens Snacklist. Ticking in the widget was not tried (it does not exist). Test Lab: [Pixel 8a](https://console.firebase.google.com/project/family-groceries-ci/testlab/histories/bh.986a21ba6a6fd20e/matrices/5508546808914360582), [Pixel 6a](https://console.firebase.google.com/project/family-groceries-ci/testlab/histories/bh.986a21ba6a6fd20e/matrices/5979382979540906984). Video, screenshots and logcat: `/workspace/snacklist/evidence/widget-android-2026-12-03/` on the box. Earlier: 23 November 2026, code version d023441d, in the app's automatic tests (22 passed). 19 November 2026, code version af0287cf, checked in the code and its automatic tests (the widget only exists on iPhone and Android).

## Alexa skill

> **List access.** The skill can use only the list you shared with it. Changing the voice default does not give the skill access to a private list. If the destination is unavailable or ambiguous, nothing is added.
>
> **Earlier verification.** 19 December 2026, code version 74f0b85f, Alexa handler and store integration tests, without a live skill change.

**What it does.** With the Snacklist skill a list member can say „Alexa, sag Snacklist, füg Milch und Eier hinzu“; the items land on the selected list, sorted by category, and Alexa says „Ich habe Milch und Eier auf die Snacklist gesetzt.“ What is open already it names in one sentence: „Schon auf der Snacklist: Milch.“ Saying just „Butter“ while „Butter Weihenstephan“ (a brand) or „Bio Butter“ is open, Alexa asks whether to add another Butter; yes adds it, no adds nothing. With „Butter gesalzen“ open, plain „Butter“ is simply added. An amount said after the item counts too: „Zwiebeln drei“ adds 3 Zwiebeln. A product name that starts with a number stays whole: „Drei Glocken Nudeln“ is one item. „Alexa, frag Snacklist, was auf der Liste steht“ reads the open items (up to ten, then „und N weitere“; with eleven it reads all eleven). On an Alexa device set to English it understands "Alexa, ask Snacklist to add milk and eggs" and "Alexa, ask Snacklist what's on the list" and answers in English ("I put milk and eggs on Snacklist."). The skill passed Amazon certification and has been live in the Alexa Skill Store worldwide since 2026-11-16.

**Named lists** (checked on a test copy of Snacklist on our own computer, not yet with a real Alexa device; not yet with a real device after the public launch either). „Alexa, öffne Snacklist und füge Luftballons zur Geburtstag Liste hinzu“ puts Luftballons on the list Geburtstag: „Ich habe Luftballons auf die Liste Geburtstag gesetzt.“ Without a list name the items go to the person's default list; with several lists Alexa names the list used. If Alexa cannot find the named list, it adds nothing and asks for the list’s name. If several lists match, it adds nothing and asks the person to choose the list in Snacklist. The skill is live, but claim named lists only once a real device has confirmed them.

Since 10 November 2026 the skill is called Snacklist, with the invocation „snacklist“; the old Hummlist skill (invocation „humm list“) was never published and had no testers; it still answers until it is removed. Never mention it in copy.

**How to get there.**
1. In the Alexa app open the skill „Snacklist“ in the Skill Store and tap „Zur Verwendung aktivieren“.
2. Sign in to Snacklist and tap „Erlauben“ on the page „Zugriff erlauben?“ (it names „Amazon Alexa“). A browser sign-in that has just expired still opens that page. The page then says „Verbunden“ (EN "Connected") until the Alexa app takes over. A sign-in that cannot be refreshed opens the start screen, and signing in again comes back here.
3. Say „Alexa, sag Snacklist, …“ (EN: "Alexa, ask Snacklist to …", "Alexa, tell Snacklist …", "Alexa, open Snacklist") (for example „… ich brauche Milch“, „… füge Milch hinzu“, „… setz Milch drauf“), „Alexa, frag Snacklist, …“ or „Alexa, öffne Snacklist“. If Alexa mishears the name, say „Alexa, öffne Snacklist“ first, then a whole phrase such as „füge Milch und Eier hinzu“ (EN "add milk and eggs"). The item names alone are not enough after opening. To end it: Snacklist → „Mehr“ (EN: "More") → „Integrationen & Zugänge“ (EN: "Integrations & Access") → „Amazon Alexa trennen“ (EN: "Disconnect Amazon Alexa") → „Trennen“, or disable the skill in the Alexa app. Disabling the skill also removes „Amazon Alexa“ from that page. A connection nobody used for 12 months is removed, Zugänge entry included.

**How to name it** (the legal rules of 27 November 2026, which replaced the earlier ones). Always „Snacklist-Skill für Amazon Alexa“ (EN "Snacklist skill for Amazon Alexa"), and say what the skill lets people do („Mit dem Snacklist-Skill für Amazon Alexa kannst du …“), never „Alexa macht …“. Example sentences start with „Alexa,“ (never „Hey Alexa“) and only the ones above, as written. A page or listing that names Alexa carries „Amazon, Alexa und alle zugehörigen Marken sind Marken von Amazon.com, Inc. oder seinen verbundenen Unternehmen.“ (EN "Amazon, Alexa, and all related marks are trademarks of Amazon.com, Inc. or its affiliates."). Text only: no Alexa logo, no „Just Ask Alexa“ badge, no Echo picture. The Skill Store pages: https://www.amazon.de/dp/B0HRTTRGZ2 (German), https://www.amazon.com/dp/B0HRTTRGZ2 (English). „Amazon Alexa“ is only the connection's name in „Zugänge“.

**Never claim.**
- That the skill needs an invitation or is not yet in the Alexa Skill Store.
- That it speaks any language besides German and English, or that it is listed in every country (it is live worldwide since 2026-11-16, but supports only the German and English locales).
- That it needs Premium (it is free, also after Premium launches).
- That it works for ticking items off or moving them (add and read only).
- That „Alexa, setz Milch auf die Snacklist“ (EN "Alexa, add milk to Snacklist") works: without „sag/frag/öffne Snacklist“ ("ask/tell/open Snacklist") Alexa's own lists take the sentence.
- That after „Alexa, öffne Snacklist“ (EN "Alexa, open Snacklist") the item names alone are enough. The next sentence has to be a whole phrase, such as „füge Milch und Eier hinzu“ (EN "add milk and eggs").
- Exact deletion periods beyond what the privacy policy says (its wording still waits for approval).

**Unverified.** Real Alexa voice, the Alexa app screens and the linking flow (no device or Amazon account here).

**Last verified.** 16 December 2026, before it reached the main code (widget tests): a browser sign-in that has just expired still opens „Zugriff erlauben?“, and one that cannot be refreshed opens the start screen, and signing in again returns. Earlier: 15 December 2026, from the alexa function tests: a launch answer is „Was soll auf die Liste? Sag zum Beispiel: füge Milch und Eier hinzu.“ with the same words as the reprompt (EN "What should go on the list? Say for example: add milk and eggs.", reprompt "Say for example: add milk and eggs.") and carries no Dialog directive. Earlier: 29 November 2026, code version 87c80432, in the web app: the page name „Integrationen & Zugänge“. The same day, code version 1c480ef6, against a local server, in the automatic tests (German and English): linking, adding and reading the list by voice (all passed). Earlier: 28 November 2026, before it reached the main code (widget tests and goldens; not yet driven in the web build): the page name „Integrationen & Zugänge“ where „Amazon Alexa trennen“ sits. Earlier: 28 November 2026, code version 15145842, against a local server, in the automatic tests (German and English): linking, adding and reading the list by voice (all passed). Earlier: 27 November 2026, code version 72516831, against a local server with assistants locked: linking, adding and reading back in German and English, two households, the skill switched off and disabled, forged requests refused. Earlier: 23 November 2026, code version d023441d, on a local server: the request to link the account in German and English, and an old request refused. 19 November 2026, code version af0287cf, the server's answers on a local copy: an unlinked user asked to link (German and English), unsigned and stale requests refused. Earlier: 19 November 2026, code version af0287cf, checked in the code (Alexa itself needs an Echo or the Alexa app; the server's answers were last driven on 18 November 2026, code version 0ca5dcc9). The named lists: code version 95316b50, checked by the team on 13 November 2026 on a test copy on our own computer.

## Snacklist Premium

**Internal OB-R2 pilot (off).** Every household option leads to Premium immediately after setup. On the guest screen, Close is visible immediately and has the same width and primary styling as the purchase button. Close and Continue free both lead to the answer question. A guest choosing to buy must sign in before seeing the live plans. Check yearly renewal text and the store purchase button with a simulated store. Last verified in Flutter tests on 2 January 2027 against `010e6de3`.

**Unreleased · paid-live-sharing (off).** Check both languages on plans and in Help. Keep the free sharing wording until the server confirms the switch applies to this account. Accounts created before switch-on keep that wording. For newer accounts, the plans explain that Premium lets you create shared lists and invite people. Invited members can join and edit for free. Last verified in Flutter tests on 2 January 2027 against `f1483270`.

Snacklist Premium covers all of your lists, private and shared. Sharing a list does not give other members your Premium benefits. An earlier unlock for one list stays with that list.

**Subscription status.** After you cancel a yearly or monthly subscription, **More → Snacklist Premium** shows when it ends once the store update arrives. The end date also shows after reopening the app once the server has synced. Otherwise it shows when your plan renews, even if an older yearly plan still covers the list. After your subscription expires, you can see how long the list stays covered. Monthly availability depends on the store release. Last verified on 1 January 2027 against `4646a805` plus this change with simulated store updates and local database tests.

Your appearance carries through Premium, including billing reminders and help with refunds. Last verified in the private Market pilot on 21 December 2026 at `5d21b541`.

**Internal first trip preview.** Keep this out of published copy while the preview is off. On an eligible phone, a shopper who has confirmed missing ingredients can choose to see Premium plans. They can choose **Continue free** after adding the ingredients or use the back arrow at the top of either plan. Both paths keep the groceries on the list for free. Each plan shows its own price. The purchase button names the action and a screen reader also announces its price. What Premium adds is the ability to connect a compatible AI assistant they already use. The assistant itself is separate. A recipe example or compatibility question does not guarantee their service supports the connection. Last verified on 20 December 2026 at local commit `8bc7fb8e` with Flutter store fixtures.

**After purchase in this preview.** The app shows how to connect an existing compatible assistant. For another assistant, choose **Copy server address** / **Adresse kopieren** if it needs the MCP address. The address replaces the setup instructions in one step. The shopper chooses access separately. Setup is also available from **More → Integrations & Access**. Last verified on 21 December 2026 at local commit `4046463e` using simulated store results.

**What it does.** Yearly renews automatically and Lifetime is a one-time purchase where available. Check the store for the current terms and price. Since 24 November 2026 AI assistants and the API need Premium of your own account (an older plan or free unlock for a list does not open them for its members; testers keep their access), with up to 1,000 requests per account a day shared between them and 60 a minute. Siri and the Alexa skill stay free. „Verlauf“ and the planned-and-added comparison after a shopping trip are switched off for everyone, so Premium offers neither. Premium connects your own compatible AI assistant to your lists. The assistant is separate. Ask it to add ingredients from a recipe or adjust quantities, then check off the items in Snacklist at the store. „Passt mein Assistent?“ / "Check compatibility" has a message you can copy and send to your assistant to ask whether it can connect. It also explains that Premium applies to your account across your lists. Everyone else can still use the list for free. „Weitere Premium-Funktionen“ / "More Premium features" describes personal automations when the API is enabled. Never name an assistant brand for Premium (a legal rule). Beta lists with a free unlock see „In der Beta kostenlos freigeschaltet, bis Snacklist Premium startet“ (EN: "Free in the beta, until Snacklist Premium launches") with „Du zahlst nichts, und nichts verlängert sich automatisch. Bevor die kostenlose Freischaltung endet, sagen wir dir mindestens 4 Wochen vorher Bescheid.“ (EN: "You pay nothing, and nothing renews automatically. We'll let you know at least 4 weeks before the free unlock ends.") and a link „Mehr dazu in der Datenschutzerklärung“ (EN: "More in the privacy policy"); these are texts the legal review approved. Testers and app review see „Kostenlos freigeschaltet (Test und App-Prüfung)“ (EN: "Unlocked free of charge (testing and app review)") instead. They also see the row „Snacklist Premium“ in Mehr. Someone with only a list unlock sees „Diese Freischaltung gilt für diese Liste. Snacklist Premium selbst gilt für dein Konto.“ (EN: "This unlock applies to this list. Snacklist Premium itself applies to your account."). An eligible account with a beta Lifetime grant sees „Snacklist Premium Lifetime, kostenlos als Dank für die Beta“ (EN: "Snacklist Premium Lifetime, free as a thank-you for the beta") with „Du zahlst nichts, und nichts verlängert sich automatisch. Es ist kein Kauf. Die Freischaltung gilt für dein Konto, solange es besteht und wir Snacklist betreiben. Löschst du das Konto, endet sie. Es gibt nichts zu erstatten, weil du nichts gezahlt hast.“ (EN: "You pay nothing, and nothing renews automatically. It is not a purchase. The unlock applies to your account for as long as it exists and we run Snacklist. If you delete the account, it ends. There is nothing to refund, because you paid nothing."). Accounts created after the launch do not get it. The link „Doppelt gekauft? So bekommst du dein Geld zurück“ (EN "Bought it twice? How to get your money back") shows only to people whose account or list has a purchase, never to someone whose Premium is only a free unlock.

**How to get there.** Open „Mehr“ / "More" → „Snacklist Premium“. The row appears for an existing unlock or when the offer switch is on in a supported build. Eligible new accounts on iPhone and Android can see the same offer once after guided setup. „Kostenlos weiter“ / "Continue free" opens the list with the items intact. People joining by invitation skip the onboarding offer. The web shows information and help.

**Note.** The privacy policy explains the free unlock in the section „Snacklist Premium in der Beta“ (snacklist.app/datenschutz#premium-beta): testers and Apple's and Google's app review get Premium for free until the team ends it, and it never turns into a paid purchase. The same section explains the free unlock for an account as thanks for the beta (Snacklist Premium Lifetime), which is never a purchase either.

**Never claim.**
- That a specific plan, price or discount is available in every store.
- That Siri or Alexa need Premium (they stay free). That AI assistants or the API work without the account's own Snacklist Premium (they already need it in production; testers keep their access).
- That Google Assistant or Apple Watch exist or are coming.
- That there is a free trial.
- That a beta grant applies to everyone sharing the list. Check the account’s actual grant.
- That the web app shows the offer, its pizza animation or its heading „Vom KI-Chat bis zum Einkaufswagen“ / "From AI chat to shopping cart". The web app shows the account information and help.
- That every user always sees the Premium row in More. Availability depends on the build, offer switch and entitlement.
- That Premium includes an export: the only export is the free „Meine Daten exportieren“.
- That Premium unlocks „Verlauf“, older trips or the planned-and-added comparison: those are off for everyone, not locked.

**What the example shows.** The shopper already has basil. The assistant adds the three missing pizza ingredients and replies „Erledigt.“ / "Done." before the trip. The shopper checks off those items. This is a local example. Only a connected assistant can edit a real list from a chat.

**Unverified in this review.** Live purchases, regional prices and access through a particular assistant plan.

**Last verified.** On 30 December 2026 at `dea878ad`, a Flutter widget test checked the monthly renewal date alongside a cancelled household plan and the switch to the household end date after expiry.

On 20 December 2026 at `a853e78d`, simulated store checks covered the English and German offers, keeping the list free, compatibility help, plan selection, renewal terms, restore, motion and scaled text. Earlier: 29 November 2026, code version 1c480ef6, in the web app (German): the Mehr row and status for an account with its own Premium, another member seeing none, and the beta-thanks line. Earlier: 28 November 2026, code version 15145842, in the web app (German): the Mehr row and status for an account with its own Premium, another member seeing none, and the beta-thanks line. Earlier: 27 November 2026, code version 72516831, in the web app (German): the Mehr row and status for an account with its own Premium, another member seeing none, the beta-thanks line. Earlier: 26 November 2026, code version e6697500, in the web app (German): the Mehr row and status for an account with its own Premium, another member seeing none, the beta-thanks line, and the API refusing an account without Premium of its own until it gets the free unlock. Earlier: 25 November 2026, code version 448caf1d, in the web app (German): the Mehr row and status for an account with its own Premium, another member seeing none, and the beta-thanks line. Earlier: 24 November 2026, code version 8290425e, with the Lifetime wording that reached the main code the same day, in the app's automatic tests only (no web drive): the used-elsewhere note, the refund help's reason and a Lifetime holder's page without household wording. Earlier: 24 November 2026, code version 8290425e, in the web app (German): the Mehr row and status for an account with its own Premium, another member seeing none, the beta-thanks line, and a household's tester unlock with the note that it is the household's. Earlier: 23 November 2026, code version 60d670b8f, in the web app: the Premium page's two benefit lines with the limits, „KI-Assistenten, die MCP unterstützen, mit eurer Liste verbinden (bis zu 1.000 Anfragen pro Konto und Tag, 60 pro Minute)“ and „Eigene Automationen mit der Snacklist API (bis zu 1.000 Anfragen pro Konto und Tag, 60 pro Minute)“, at 390 and 358 px. Earlier: 23 November 2026, code version d023441d, in the web app (German): the Mehr row and status for an account with its own Premium, another member seeing none, and the beta-thanks line. 22 November 2026, before it reached the main code, in the app's automatic tests and screenshots of the page with sales switched on (no one sees that page today): the heading „Snacklist Premium für dich“, above the buy button „Premium gilt dann für dein Konto, in jedem Haushalt, in dem du Mitglied bist.“, and on the web „… Danach ist es auch hier für dein Konto freigeschaltet.“ Earlier: 22 November 2026, before it reached the main code, in the web app (German): the new page line „Snacklist Premium gilt für dein Konto auf allen deinen Listen.“ and the new beta-thanks text, and with sales switched on no refund link for a free unlock alone, but for someone who bought. Earlier: 22 November 2026, before it reached the main code, in the web app (German): the beta-thanks line for an account with its own grant, the API answering it under the lock, and another member's page unchanged. 22 November 2026, code version 746d8d09, in the web app (German): the page with both lines, the AI-assistant line and „Eigene Automationen mit der Snacklist API“. 19 November 2026, code version af0287cf, in the web app (German); the two locks seen in the web app: a household without Premium gets the locked 40-day-old trip in „Verlauf“ and the locked card after a trip.

## Notification when someone adds something

> **Market.** If the name preference can’t load, Retry reads it again. The app waits for the saved setting before showing the switch. Last verified in Flutter on 26 December 2026 at `6ae6d2c7`.

**What it does.** On supported iPhones and Android phones, open „Mehr → Benachrichtigungen & Erinnerungen“ / “More → Notifications & Reminders”. Turn on „Wenn jemand etwas hinzufügt“ / “When someone adds something” and allow notifications. The alert starts off. Tap an alert to open the list.

If a list member adds milk, you might see „Lea hat Milch hinzugefügt“ / “Lea added milk”. Several additions can arrive as one count. Pharmacy and drugstore items stay unnamed. You get no alert for your own additions or for additions while the other person is shopping.

**Your name.** „Meinen Namen in Mitteilungen weglassen“ / “Leave my name out of notifications” makes other shoppers see „Jemand“ / “Someone”. This choice is available on the web too. A failed read offers „Erneut versuchen“ / “Try again”. If saving fails, the switch returns to its previous position.

**Market.** The switches use your chosen colours. Last verified on 21 December 2026 at local commit `fc0e2722` in the release settings and Flutter tests for retry and a failed save. Delivery on a phone remains unverified.

**Earlier checks.** 29 November 2026, code version 87c80432, in the web app and in a test build with all notifications switched on (German and English): the notifications page with only „Meinen Namen in Mitteilungen weglassen“ in the browser, with no icon and no text under it. Earlier: 28 November 2026, before it reached the main code (widget tests and goldens; the web build shows only the name switch, driven in German and English): the shorter text under the first switch, and no icon or text with the name switch. Earlier: 28 November 2026, code version 15145842, in the web app as users have it and in a test build with all notifications switched on (German and English): Mehr → „Benachrichtigungen & Erinnerungen“ right after „Einstellungen“, its page with only „Meinen Namen in Mitteilungen weglassen“ and no notification switch or reminders in the browser. Earlier: 27 November 2026, code version 72516831, in a test build of the web app (German): Mehr → „Mitteilungen“ right after „Einstellungen“ with only „Meinen Namen in Mitteilungen weglassen“, which moves at once and is saved; Einstellungen without it. In the web app as users had it then (before the change of 27 November): no „Mitteilungen“, and its link opens Mehr. Earlier: 27 November 2026, before it reached the main code, in a test build of the web app (German and English): a spinner while the choice loads, the „Konnte nicht geladen werden.“ line with „Erneut versuchen“ when it cannot load, the button greyed out while it tries again, then the switch. 26 November 2026, before it reached the main code, in the app's automatic tests: „Meinen Namen in Mitteilungen weglassen“ and the Mitteilungen entry show with the feature switched off, and the first switch does not. 26 November 2026, before it reached the main code, in the app's automatic tests: the switches sit on their own page under Mehr → Mitteilungen (since 27 November „Benachrichtigungen & Erinnerungen“), move at once when tapped and go back with a message when saving fails. 23 November 2026, code version d023441d, in a test build of the web app (German): only „Meinen Namen in Mitteilungen weglassen“ shows in the browser, and it is saved. 22 November 2026, before it reached the main code, in the database tests and the app's automatic tests (no phone and no Firebase project were available).

## Shopping-day reminder (weekday fallback)

> **List access.** If a shopper loses their default list, reminders pause. Choosing a new default resumes the saved schedule for that list. A list they were invited to never takes over automatically.
>
> **Earlier verification.** 19 December 2026, code version 98c82a5a, database and picker tests.

**When it appears.** On supported phones the [shopping reminders](#shopping-reminders) editor takes precedence. The older „Einkaufstag-Erinnerung“ / “Shopping-day reminder” section appears only when that editor is unavailable and weekday reminders are enabled.

Choose one or more shopping days in More → Notifications & Reminders. The first selection asks for permission. Each tap saves immediately. Changing these choices replaces existing schedules with reminders for 19:00 local time the evening before each selected day. The reminder can include the open item count. Tap it to open the list.

**Never claim.**
- That everyone sees both reminder editors or that tapping a weekday preserves custom times.
- That the reminder names items or that delivery at exactly 19:00 is guaranteed.
- That it works in the web app or by email.

**Market.** Even at larger text sizes several weekdays can stay selected. The buttons carry the full day names for screen readers. Last verified on 21 December 2026 at local commit `fc0e2722` in Flutter accessibility tests. Delivery on a phone remains unverified.

**Earlier checks.** 29 November 2026, code version 1c480ef6, in a test build of the web app with all notifications switched on (German and English): no shopping-day section on the notifications page in the browser. Earlier: 28 November 2026, code version 15145842, in the web app as users have it and in a test build with it switched on (German and English): „Benachrichtigungen & Erinnerungen“ in Mehr without a shopping-day section in the browser. Earlier: 27 November 2026, code version 72516831, in the web app (German): no „Mitteilungen“ and no „Einkaufstag-Erinnerung“. Earlier: 26 November 2026, before it reached the main code, in the app's automatic tests: the weekdays sit under Mehr → Mitteilungen, not in Einstellungen. 23 November 2026, code version d023441d, in a test build of the web app (German): no „Einkaufstag-Erinnerung“ in the browser. The rest from the code only: no phone was available.

## Shopping reminders

**Internal OB-R2 pilot (off).** With `push-shopping-reminders`, skip after the answer question or pick the shopping day, offset and time. Remind me asks signed-in shoppers for permission. Refusing creates no reminder. Guests can save a draft without Firebase or permission. Signed-in delivery requires a configured push build. Try signing in to activate it, then edit under More → Notifications & Reminders. Delivery needs permission and a successful save. Last verified in Flutter tests on 2 January 2027 against `010e6de3`.

> **Market.** The clock and typed time entry follow the selected colours. Confirm the time and then save the reminder. Last verified in Flutter on 26 December 2026 at `6ae6d2c7`.

> **List access.** If a shopper loses their default list, reminders pause. Choosing a new default resumes the saved schedule for that list. A list they were invited to never takes over automatically.
>
> **Earlier verification.** 19 December 2026, code version 98c82a5a, database and picker tests.

**What it does.** On supported iPhones and Android phones open „Mehr → Benachrichtigungen & Erinnerungen“ / “More → Notifications & Reminders”. Under „Einkaufserinnerungen“ / “Shopping reminders”, choose „Erinnerung hinzufügen“ / “Add reminder”. Pick one shopping day, choose „Am Tag davor“ / “The day before” or „Am Einkaufstag“ / “On the day”, then choose a time in five-minute steps. A new reminder starts at 19:00 on the day before. Use the time wheel on iPhone, the clock dial on Android or type a time.

Choose „Speichern“ / “Save” to keep it. The first save asks for notification permission. The row shows the next date and time. If today’s time has passed, Snacklist tells you when to expect the first reminder. Tap a row to edit or delete it. Deleting the last one turns reminders off.

You can save up to 14 personal reminders. Two times for the same day are fine. Exact duplicates are refused. „Morgen ist Einkaufstag“ / “Shopping day tomorrow” and „Heute ist Einkaufstag“ / “Shopping day today” can include the number of open items. Other shoppers have their own schedules.

**Never claim.**
- A guarantee of delivery at the exact minute chosen.
- That the reminder names items, or that it is set for the whole list.
- That it works in the web app or by email.

**Market.** If reminders fail to load, tap „Erneut versuchen“ / “Try again” or wait for the automatic retry. Choose Save to keep a new reminder. Last verified on 21 December 2026 at local commit `fc0e2722` in the release settings and Flutter tests using simulated reminder services. Delivery on a phone remains unverified.

**Earlier checks.** 29 November 2026, code version 87c80432, in a test build of the web app with all notifications switched on (German and English): no reminders card on the notifications page in the browser. Earlier: 28 November 2026, before it reached the main code (widget tests and goldens; not yet driven in the web build): the title „Einkaufserinnerungen“ inside the card, and no hint text. Earlier: 28 November 2026, the time wheel and dial in the app's automatic tests and screenshots (no phone). Before that: 28 November 2026, code version 15145842, in a test build of the web app with reminders switched on (German and English): no reminders section in the browser, as expected (phones only). Earlier: 26 November 2026, before it reached the main code, in the database tests and the app's automatic tests. No phone was available.
