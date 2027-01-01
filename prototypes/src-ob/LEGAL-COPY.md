# Onboarding copy and pricing record

ARB means the same key in `app/l10n/app_en.arb` and `app/l10n/app_de.arb`.
The inventory covers 07004db6, a34ce01e, d44dc427, v4 (c38e6bf3) through OB-R2 and OB-R2B. Retired rows are historical only. Values in braces stand for
sample data, counts or store prices. Append future changes and retain old
wording in the retired section. A factual reference does not clear a translation.

## Store amounts

The price order is yearly, monthly and Lifetime. The final column divides
the yearly total by twelve and rounds to the nearest cent.

| Store | Yearly | Monthly | Lifetime | Per month |
| --- | --- | --- | --- | --- |
| DE | 24,99 € | 3,99 € | 149,99 € | 2,08 € |
| US | $24.99 | $3.99 | $149.99 | $2.08 |
| GB | £21.99 | £3.99 | £129.99 | £1.83 |
| AU | A$39.99 | A$6.99 | A$229.99 | A$3.33 |

- Source for all four storefronts is the App Store Connect record supplied
  for the v4 pricing correction. Yearly and Lifetime were changed and verified
  on 2026-11-11. The 2026-12-30 readbacks confirm GB yearly and all four
  monthly prices. These supersede the October GB amounts. DE uses the
  matching app/ios/Snacklist.storekit.
- docs/MCP.md and site/content/guides/en/claude.md describe list writes
  and approval. site/content/legal/support-en.md explains free features.
  The local draft is in app/lib/onboarding/onboarding_cubit.dart. Text
  sharing here is a simulated static copy.
- In v6, opt-in on the store screen saves only store names. The v5
  preference fields and personalized chat are absent from v6.
  There is no analytics consent or consent version change.

## OB-R2 and OB-R2B · Terra fixes after 668f9f84

Proposed copy only, pending Legal review. This section supersedes the earlier
phone disclaimer and direct-to-list description for OB-R2B. The prototype
never sends or persists answers or consent choices. Decline and abandonment
must produce no analytics events. Both choices are initially unselected.

### Phone

| English | Deutsch | Status |
| --- | --- | --- |
| May we use your answers to improve onboarding? | Dürfen wir deine Antworten nutzen, um den Einstieg zu verbessern? | unchanged, needs Legal check |
| We’d use your answer about who shops in your household and whether you pasted or typed a list. We’d exclude all list contents. | Wir würden auswerten, wer bei euch einkauft und ob du eine Liste eingefügt oder eingetippt hast. Den Inhalt deiner Liste würden wir nicht verwenden. | needs Legal check |
| With your consent, we’d send these answers to PostHog in the EU under an anonymous ID. We’d link them to your account only if you sign up later. | Mit deiner Zustimmung würden wir diese Antworten unter einer anonymen ID an PostHog in der EU senden. Nur wenn du dich später registrierst, würden wir sie mit deinem Konto verknüpfen. | needs Legal check |
| If you decline or make no choice, we store nothing. | Wenn du ablehnst oder nichts auswählst, speichern wir nichts. | needs Legal check |
| Accept / Decline | Zustimmen / Ablehnen | unchanged, needs Legal check |
| Join with a code | Mit Code beitreten | verbatim joinWithCode, also at entry |
| Share preview | Vorschau zum Teilen | verbatim, also in jump controls |
| Demo only. Nothing sent. | Nur eine Demo. Es wurde nichts gesendet. | verbatim text preview |
| No items yet | Noch keine Artikel | verbatim empty state |
| Continue | Weiter | verbatim onboardingNext |
| Back | Zurück | verbatim back label, now visible on text previews |

### Comparison panel

| English | Deutsch | Status |
| --- | --- | --- |
| Only “We take turns” or “Shop together” triggers the offer. “Just me” goes straight to consent. Everyone sees consent before the list. | Nur „Wir wechseln uns ab“ oder „Wir gehen zusammen“ führt zum Angebot. Bei „Nur ich“ folgt direkt die Einwilligungsfrage. Alle sehen sie vor der Liste. | needs Legal check |

### Open Legal questions

May the proposed events cover only the household choice and entry method,
excluding all list contents and invite codes? May a later sign-up link
consented events via identify? The proposal excludes linking an account
already created for sharing or joining. Confirm the wording and timing for
that case and for users who choose neither paste nor typing. The same
consent screen now follows setup directly when OB-R2B skips Premium.

## OB-R2 and OB-R2B mini explainers · 2027-01-01 · 21:53 CET

These are the same in motion and as still frames. The Premium example
illustrates tick_items locally before the offer, without changing the list or
contacting an assistant. Alex is a fictional example, independent of user input.

| English | Deutsch | Status |
| --- | --- | --- |
| Example · Paste | Beispiel · Einfügen | needs Legal check |
| Milk, Bread, Milk | Milch, Brot, Milch | needs Legal check |
| Premium · Example chat · your list | Premium · Beispielchat · deine Liste | needs Legal check |
| Premium · Example chat · sample list | Premium · Beispielchat · Beispielliste | needs Legal check |
| Example · Shared list | Beispiel · Gemeinsame Liste | needs Legal check |
| Alex → You | Alex → Du | needs Legal check |
| Example · Group by store | Beispiel · Nach Laden gruppieren | needs Legal check |
| Supermarket | Supermarkt | needs Legal check |
| Drugstore | Drogerie | needs Legal check |
| Milk / Bread / Eggs / Toothpaste | Milch / Brot / Eier / Zahnpasta | verbatim sample items |
| Check off “{item}” on my shopping list. | Hake „{Artikel}“ auf meiner Einkaufsliste ab. | verbatim example chat |
| Nothing was sent to an assistant. | Es wurde nichts an einen Assistenten gesendet. | verbatim example chat |

## OB-R2 and OB-R2B follow-up · 2027-01-01 · 21:44 and 21:46 CET

Changes since 9315030a. The account explanation applies only to live sharing
with an account. The assistant example is a local illustration. It does not
change any items. The rows below supersede the earlier invitation prompt and
add-only description. Other Round 8 copy and review statuses still apply.

| English | Deutsch | Status |
| --- | --- | --- |
| To share, create an account | Zum Teilen brauchst du ein Konto | needs Legal check |
| Your list syncs across phones. You control who has access and can get your list back by signing in on a new phone. | Deine Liste bleibt auf allen verbundenen Handys aktuell. Du bestimmst, wer Zugriff hat. Auf einem neuen Handy meldest du dich an und hast deine Liste wieder. | needs Legal check |
| Only owners and admins can invite people to this list. | Nur Eigentümer und Admins können Personen zu dieser Liste einladen. | needs Legal check |
| Example chat · your list | Beispielchat · deine Liste | needs Legal check |
| Example chat · sample list | Beispielchat · Beispielliste | needs Legal check |
| Check off “{item}” on my shopping list. | Hake „{Artikel}“ auf meiner Einkaufsliste ab. | needs Legal check |
| Nothing was sent to an assistant. | Es wurde nichts an einen Assistenten gesendet. | needs Legal check |
| With Premium, a compatible AI assistant can add or check off items on this list from chat. | Mit Premium kann ein kompatibler KI-Assistent im Chat Artikel auf diese Liste setzen oder abhaken. | needs Legal check |
| Share list | Liste teilen | verbatim ARB flatShare, also used in jump controls |
| Create account | Konto erstellen | verbatim ARB jh2InviteSheetCreate |
| Cancel | Abbrechen | verbatim ARB cancel |
| Invite member | Mitglied einladen | verbatim ARB inviteTitle |
| Done | Fertig | verbatim ARB done |
| Shopping list / Shared list | Einkaufsliste / Gemeinsame Liste | verbatim listMain and Join, used for switching |
| Demo invite code · 246810 / Nothing sent. | Demo-Einladungscode · 246810 / Nichts gesendet. | verbatim v6 |
| Preview only · {items} | Nur Vorschau · {Artikel} | verbatim v6 |
| Milk / Bread | Milch / Brot | verbatim sample items |

The preview reuses the Round 8 count and empty state. A check mark and
strikethrough in the example illustrate the existing assistant action.
See docs/MCP.md for tick_items and add_items, and site/content/legal/support-en.md
for invitation roles. A joined member can export text but cannot issue an invite.

**Device-only list safety remains unverified.** DeviceCache stores onboarding.draft
through SharedPreferencesAsync using default mobile stores. No explicit iOS
backup exclusion, Android allowBackup override, fullBackupContent or data
extraction rules were found in app sources. The repo does not establish
successful device backup and restore. No local recovery promise is added.

## Round 8 · OB-R2 and OB-R2B · 2027-01-01

Both versions replace the active v6 flow. Older entries below document frozen versions.
Reused wording retains its prior review status. Reuse does not imply approval.

### New phone copy

| English | Deutsch | Status |
| --- | --- | --- |
| Decide later | Später entscheiden | needs Legal check |
| You need an account to sync a live list and manage access. | Für die Synchronisierung einer Live-Liste und die Zugriffsverwaltung brauchst du ein Konto. | needs Legal check |
| e.g. 6 eggs, milk, bread | z. B. 6 Eier, Milch, Brot | needs Legal check |
| With Premium, a compatible AI assistant can add items to this list from chat. | Mit Premium kann ein kompatibler KI-Assistent Artikel aus dem Chat zu dieser Liste hinzufügen. | needs Legal check |
| Premium also includes API access. | Premium enthält auch API-Zugriff. | needs Legal check |
| Close | Schließen | needs Legal check |
| May we use your answers to improve onboarding? | Dürfen wir deine Antworten nutzen, um den Einstieg zu verbessern? | needs Legal check |
| This demo sends and saves nothing. | Diese Demo sendet und speichert nichts. | needs Legal check |
| Accept | Zustimmen | needs Legal check |
| Decline | Ablehnen | needs Legal check |

### Reused verbatim in the new sequence

| English | Deutsch | Source |
| --- | --- | --- |
| Who shops with you? | Wie kauft ihr ein? | OB3 |
| We take turns / Shop together / Just me | Wir wechseln uns ab / Wir gehen zusammen / Nur ich | OB3 |
| Pass the list along? | Liste weitergeben? | OB3 |
| Share as text | Als Text teilen | v6 |
| Join with a code | Mit Code beitreten | joinWithCode |
| Sign in for a live shared list | Für eine gemeinsame Live-Liste anmelden | OB3 |
| Use the sample code 246810. | Nutze den Beispielcode 246810. | Join |
| Join / Shared list | Beitreten / Gemeinsame Liste | Join |
| From WhatsApp or Notes | Aus WhatsApp oder Notizen | OB5 |
| Example data only. Separate items with commas or new lines. | Nur Beispieldaten. Trenne Artikel mit Kommas oder Zeilenumbrüchen. | OB5 |
| Use example | Beispiel einsetzen | OB5 |
| Continue | Weiter | onboardingNext |
| Share preview | Vorschau zum Teilen | OB3 |
| Demo only. Nothing sent. | Nur eine Demo. Es wurde nichts gesendet. | OB3 |
| No items yet | Noch keine Artikel | v6 |
| {n} to buy | {n} auf der Liste | OB summary |
| External AI is separate and optional. To connect an assistant, sign in and approve access. Check that your assistant’s plan supports list updates. | Externe KI ist separat und freiwillig. Um einen Assistenten zu verbinden, melde dich an und erlaube den Zugriff. Prüfe, ob dein KI-Tarif Listenänderungen unterstützt. | OB paywall |
| Lists, sharing, Siri and Alexa are free. | Listen, Teilen, Siri und Alexa sind kostenlos. | v6 |

Terms §6 limits the offer to assistant and API access. The v6 recovery notes, MP-05 renewals, four ARB purchase actions, restore and expanded limits are unchanged. Sign-in for a live list does not promise a Premium transfer.

### Comparison panel only

| English | Deutsch | Status |
| --- | --- | --- |
| Everyone sees Premium after list setup. Close, purchase or restore leads to optional consent, then the list. | Nach dem Listenaufbau sehen alle Premium. Nach Schließen, Kauf oder Wiederherstellung folgt die freiwillige Einwilligung, dann die Liste. | needs Legal check |
| Only “We take turns” or “Shop together” triggers the offer. “Just me” goes straight to the list. No other signals. | Nur „Wir wechseln uns ab“ oder „Wir gehen zusammen“ führt zum Angebot. „Nur ich“ führt direkt zur Liste. Keine weiteren Signale. | needs Legal check |
| Future research only — import from other list apps or parse free text with a fast, inexpensive model. This demo just splits pasted items and removes duplicates. | Später untersuchen — Import aus anderen Listen-Apps oder Freitextanalyse mit einem schnellen, günstigen Modell. Die Demo trennt nur eingefügte Artikel und entfernt Duplikate. | needs Legal check |
| Proposed only, pending review. With consent, send answer events to PostHog EU project 319492 under the anonymous ID. At sign-up, identify links them to the user ID. Without consent, store nothing. This replaces the device-only assumption. The demo neither saves nor sends answers. | Vorschlag zur Prüfung. Mit Einwilligung gehen Antworten als Ereignisse unter der anonymen ID an PostHog EU, Projekt 319492. Bei Registrierung verknüpft identify sie mit der Nutzer-ID. Ohne Zustimmung nichts speichern. Das ersetzt die bisherige rein lokale Speicherung. Die Demo speichert und sendet keine Antworten. | needs Legal check |

### New Legal questions · proposed data flow only

1. May affirmative consent replace the OBL device-only assumption with answer events on the anonymous ID in PostHog EU project 319492? Which answer categories, notice, purpose, retention and deletion rules are permitted? Can we exclude raw text, list contents and invite codes entirely?
2. Does linking prior events to the user ID via PostHog identify at sign-up require separate consent? How should we handle a user who signed in to join before the prompt, withdrawal, and identity reset on shared devices?
3. Is the post-offer sequence appropriate, with no storage or events on decline, abandonment or R2B bypass? Is the temporary household answer acceptable for deciding whether to show the offer before consent?

The prototype uses only transient state. Both choices discard the answers. The editable mock list remains in memory. There is no analytics SDK, event queue, identify call or network submission.

## Round 7 · OB-W v6

### Cumulative review since v3

The following three tables are the complete current review list relative to
d44dc427. Older sections are historical. The prices above are data. The
verified ARB purchase actions and MP-05 terms, the full recovery note and
the v3 free-feature sentence are unchanged. The new placements of the ARB
labels inviteTitle and tripItemName are included for context review.

#### New or changed in v6

| English | Deutsch | Status |
| --- | --- | --- |
| Demo invite code · 246810 | Demo-Einladungscode · 246810 | needs Legal check |
| Nothing sent. | Nichts gesendet. | needs Legal check |
| Sign in to invite & back up | Zum Einladen und Sichern anmelden | needs Legal check |
| Sign in to Snacklist to let Claude add missing ingredients from chat. Claude is a separate, optional AI service. | Melde dich bei Snacklist an, damit Claude fehlende Zutaten aus dem Chat hinzufügen kann. Claude ist ein separater, optionaler KI-Dienst. | needs Legal check |
| Restoring purchases recovers Premium only. Sign in before switching phones to back up your list. | „Käufe wiederherstellen“ stellt nur Premium wieder her. Melde dich vor dem Handywechsel an, um deine Liste zu sichern. | needs Legal check |
| Live sharing is free. Sign in to invite or join. | Live-Teilen ist kostenlos. Zum Einladen oder Beitreten meldest du dich an. | needs Legal check |
| Select only what you already have. The rest goes on your list. | Wähle nur aus, was du schon hast. Der Rest kommt auf die Liste. | needs Legal check |
| Remember these stores on this device for future suggestions. Clear them in More anytime. | Diese Läden für künftige Vorschläge auf diesem Gerät merken. Unter Mehr jederzeit löschbar. | needs Legal check |
| Group by store | Nach Laden gruppieren | needs Legal check |
| Store preferences saved on this device | Ladenauswahl auf diesem Gerät gespeichert | needs Legal check |
| Clear saved stores | Gespeicherte Ladenauswahl löschen | needs Legal check |
| No store preferences saved | Keine Ladenauswahl gespeichert | needs Legal check |
| Invite member | Mitglied einladen | needs Legal check |
| Item | Artikel | needs Legal check |

#### Still visible from v4 and v5

| English | Deutsch | Status |
| --- | --- | --- |
| Choose a store for {item} | Laden wählen für {item} | needs Legal check |
| Use “Move to store” on an item to put it here. | Wähle beim Artikel „Zu einem Laden verschieben“, um ihn hier einzuordnen. | needs Legal check |
| Usage limits | Nutzungsgrenzen | needs Legal check |
| Your assistants and API keys share 1,000 requests per account each day. Each assistant call counts. The daily limit resets at 00:00 UTC. | Für Assistenten und API-Schlüssel zusammen hast du täglich 1.000 Anfragen pro Konto. Jeder Assistentenaufruf zählt. Um 00:00 UTC beginnt der neue Tag. | needs Legal check |
| Each API key can send up to 20 requests at once. Capacity refills at 60 requests per minute. One API request can add up to 50 items. | Jeder API-Schlüssel erlaubt bis zu 20 Anfragen auf einmal. Pro Minute kommen 60 Anfragen nach. Mit einer API-Anfrage kannst du bis zu 50 Artikel hinzufügen. | needs Legal check |
| Your list stays free. No account needed to try it. | Deine Liste bleibt kostenlos. Zum Ausprobieren brauchst du kein Konto. | needs Legal check |
| Demo · Signed in. Your list is backed up. | Demo · Angemeldet. Deine Liste ist gesichert. | needs Legal check |
| Show my list | Meine Liste anzeigen | needs Legal check |
| Optional. Groceries start at your first grocery store. You can move them later. | Optional. Lebensmittel kommen in den ersten Supermarkt. Du kannst sie später verschieben. | needs Legal check |
| Storefront | Store-Region | needs Legal check |

#### Comparison page outside the phone

| English | Deutsch | Status |
| --- | --- | --- |
| Which store comes first? Follow tap order. | Welcher Laden zuerst? Die Auswahlreihenfolge zählt. | needs Legal check |
| When can I edit? OB-W opens the list immediately. | Wann kann ich bearbeiten? OB-W öffnet die Liste sofort. | needs Legal check |
| Which answers can we keep? Save stores only on request. | Welche Antworten dürfen bleiben? Läden nur auf Wunsch speichern. | needs Legal check |
| When do we show prices? From the list, only on request. | Wann zeigen wir Preise? Von der Liste aus, nur auf Wunsch. | needs Legal check |
| ¹ Scripted free path to the List tab, including both endpoints. Estimate: 2 s per screen + 1.5 s per tap + setup. No typing or scrolling time. Today starts in the draft editor. Its seven decision groups are name, stores, starters, manual entry, privacy, continue and join. New paths peak at plan, purchase or free, and restore. Overflow counts screens with clipped content. Vertical scrolling is allowed. | ¹ Gemessener kostenloser Weg zum Tab Liste, einschließlich Start und Ziel. Geschätzt mit 2 s je Ansicht, 1,5 s je Tipp plus Aufbau, ohne Tippen von Text oder Scrollen. Heute beginnt im Entwurf mit sieben Gruppen: Name, Läden, Vorschläge, Eingabe, Datenschutz, Weiter und Beitreten. Danach maximal drei Gruppen: Tarif, Kauf oder kostenlose Nutzung und Wiederherstellung. Überlauf zählt abgeschnittene Ansichten. Vertikales Scrollen ist möglich. | needs Legal check |
| Start with dinner or groceries. Edit the list before choosing whether to connect an assistant. The comparison uses tomato pasta and two items at home. | Mit einem Gericht oder Artikeln starten. Erst die Liste bearbeiten, dann über den Assistenten entscheiden. Der Vergleich nutzt Tomatenpasta und zwei Vorräte. | needs Legal check |
| OB-W v6 | OB-W v6 | needs Legal check |
| Stores | Läden | needs Legal check |

### Evidence and question for Legal

- At origin/main 4646a805, site/content/legal/terms.md §6 limits Premium
  to assistant and API access. app/l10n/app_en.arb and app_de.arb describe
  these in premiumBenefitAi, premiumBenefitApi and premiumRequires.
  docs/MCP.md and supabase/functions/mcp/tools.ts document adding items.
  No item names are rendered on this paywall or sent to an assistant.
- Terms §7 says the usage limits appear on the purchase screen. In
  app/lib/purchases/premium_screen.dart the production offer links to Terms
  and shows the selected plan's renewal text but omits those figures inline.
  OB-W keeps the entire v5 limits section visible below Restore.
  **May technical limits be collapsed in a future version, and how should
  production and §7 be reconciled?** No disclosure is collapsed in v6.
- The prototype retains the exact approved no-account note. The signed-in
  production purchase model in Terms §6 differs from this prototype.
  The simulated sign-in, invitation and backup do not grant an entitlement.
  The invitation follows the owner flow in site/content/legal/support-en.md
  and support.md. Recovery wording separates store purchases from list sync.

## Round 6 · OB-W v5

The records below are new or rewritten unless a source is given. Product
evidence comes from origin/main at 4646a805.

- For the example conversation see docs/MCP.md and supabase/functions/mcp/tools.ts
  (list_items, add_items). The example only reads mock items in memory.
  The final disconnect sentence in both languages reuses site/content/legal/support-en.md
  and site/content/legal/support.md, line 115. The preceding sentences need review.
- Those support pages also describe invite links and codes. The mock backup
  shows the success case after sign-in and sync in app/lib/onboarding/onboarding_cubit.dart.
- docs/API.md lines 508–511 specify the account allowance, per-key rate and
  50-item API batch. docs/MCP.md documents a separate assistant batch size.
  All limits are visible. No new consent or analytics version is introduced.

| English | Deutsch | Source or review status |
| --- | --- | --- |
| Already at home | Schon zu Hause | needs Legal check |
| Show my list | Meine Liste anzeigen | needs Legal check |
| Choose a store for {item} | Laden wählen für {item} | needs Legal check |
| Use “Move to store” on an item to put it here. | Wähle beim Artikel „Zu einem Laden verschieben“, um ihn hier einzuordnen. | needs Legal check |
| Pears | Birnen | needs Legal check |
| Share a copy as text, or sign in and invite someone by link or code for a free live list. | Teile eine Kopie als Text oder melde dich an und lade jemanden per Link oder Code zur kostenlosen Live-Liste ein. | needs Legal check |
| Preview live sharing | Live-Teilen ansehen | needs Legal check |
| Preview · Alex added | Vorschau · Alex hat hinzugefügt | needs Legal check |
| With Premium you can connect Claude, an optional external AI service. Sign in to Snacklist to approve which lists Claude can read and edit. You can disconnect it under Connected apps. | Mit Premium kannst du Claude verbinden, einen optionalen externen KI-Dienst. Melde dich bei Snacklist an und bestätige, welche Listen Claude lesen und ändern darf. Unter Verbundene Apps kannst du die Verbindung wieder trennen. | First two sentences need Legal check. Final sentence from support-en.md and support.md line 115. |
| Add what I still need for pasta salad with cucumber and feta. | Ergänze, was mir für Nudelsalat mit Gurke und Feta fehlt. | needs Legal check |
| Cucumber | Gurke | needs Legal check |
| Add what I still need for avocado salad with tomatoes and lime. | Ergänze, was mir für Avocadosalat mit Tomaten und Limette fehlt. | needs Legal check |
| Lime | Limette | needs Legal check |
| Add what’s missing for a salad with cucumber, lettuce and radishes. | Ergänze, was für einen Salat mit Gurke, Kopfsalat und Radieschen fehlt. | needs Legal check |
| Lettuce | Kopfsalat | needs Legal check |
| Radishes | Radieschen | needs Legal check |
| Example chat with Claude | Beispielchat mit Claude | needs Legal check |
| On your list | Auf deiner Liste | needs Legal check |
| Added to Snacklist | Zu Snacklist hinzugefügt | needs Legal check |
| Everything is on your list. | Alles steht auf deiner Liste. | needs Legal check |
| Usage limits | Nutzungsgrenzen | needs Legal check |
| Your assistants and API keys share 1,000 requests per account each day. Each assistant call counts. The daily limit resets at 00:00 UTC. | Für Assistenten und API-Schlüssel zusammen hast du täglich 1.000 Anfragen pro Konto. Jeder Assistentenaufruf zählt. Um 00:00 UTC beginnt der neue Tag. | needs Legal check |
| Each API key can send up to 20 requests at once. Capacity refills at 60 requests per minute. One API request can add up to 50 items. | Jeder API-Schlüssel erlaubt bis zu 20 Anfragen auf einmal. Pro Minute kommen 60 Anfragen nach. Mit einer API-Anfrage kannst du bis zu 50 Artikel hinzufügen. | needs Legal check |
| Demo · Signed in. Your list is backed up. | Demo · Angemeldet. Deine Liste ist gesichert. | needs Legal check |
| Tap what you have to leave it off the list. Tap again to undo. | Tippe an, was du schon hast. Es kommt nicht auf die Liste. Erneut tippen macht das rückgängig. | needs Legal check |
| Pick items or type your own to start your list. | Wähle Artikel oder gib eigene ein, um deine Liste zu starten. | needs Legal check |
| Optional. Groceries start at your first grocery store. You can move them later. | Optional. Lebensmittel kommen in den ersten Supermarkt. Du kannst sie später verschieben. | needs Legal check |
| Choose partner or family to see how sharing works. | Wähle Partner oder Familie, um das Teilen auszuprobieren. | needs Legal check |
| Optional. Remember your stores, who shops and any starter meal on this device for better suggestions next time? Clear preferences in More anytime. | Optional. Läden, wer einkauft und ggf. das gewählte Gericht für bessere Vorschläge beim nächsten Mal auf diesem Gerät merken? Unter Mehr jederzeit löschbar. | needs Legal check |
| Remember preferences | Einstellungen merken | needs Legal check |
| Don’t remember preferences | Einstellungen nicht merken | needs Legal check |
| You keep your shopping list either way. | Deine Einkaufsliste bleibt in beiden Fällen erhalten. | needs Legal check |
| Viewing plans or continuing free starts no subscription. | Wenn du die Tarife ansiehst oder kostenlos weitermachst, schließt du kein Abo ab. | needs Legal check |
| Your list stays free. No account needed to try it. | Deine Liste bleibt kostenlos. Zum Ausprobieren brauchst du kein Konto. | Reused from v4 near Continue free · needs Legal check |
| Sign in to back up & sync | Anmelden und Liste auf allen Geräten sichern | Reused from v4 on List and after the paywall note · needs Legal check |
| Feta | Feta | needs Legal check |

## Round 5 · OB-W v4

| English | Deutsch | Source or review status |
| --- | --- | --- |
| Your list stays free. No account needed to try it. | Deine Liste bleibt kostenlos. Zum Ausprobieren brauchst du kein Konto. | needs Legal check |
| Storefront | Store-Region | needs Legal check |

## Carried forward from earlier rounds

| English | Deutsch | Source or review status |
| --- | --- | --- |
| Try 246810 to preview a shared list. Joining simulates sign-in. | Mit 246810 öffnest du eine gemeinsame Liste. Die Anmeldung wird simuliert. | needs Legal check |
| Your shopping list | Deine Einkaufsliste | needs Legal check |
| Sign in to back up & sync | Anmelden und Liste auf allen Geräten sichern | needs Legal check |
| Upgrade to Premium | Auf Premium upgraden | needs Legal check |
| Premium active | Premium aktiv | needs Legal check |
| No renewal. | Keine Verlängerung. | needs Legal check |
| Renews on | Verlängert sich am | needs Legal check |
| Manage or cancel in App Store / Google Play | Im App Store / bei Google Play verwalten oder kündigen | needs Legal check |
| Demo only. Open Subscriptions in your store profile and choose Snacklist to change or cancel your plan. | Nur Demo. Öffne in deinem Store-Profil die Abos und wähle Snacklist zum Ändern oder Kündigen. | needs Legal check |
| Start your list | Starte deine Liste | needs Legal check |
| Plan a dinner | Ein Gericht planen | needs Legal check |
| Avocado toast | Avocadotoast | needs Legal check |
| Start with groceries | Direkt Artikel wählen | needs Legal check |
| Join a shared list with a code | Mit Einladungscode beitreten | needs Legal check |
| Store name | Ladenname | needs Legal check |
| Who shops? | Wer kauft ein? | needs Legal check |
| With partner or family | Mit Partner oder Familie | needs Legal check |
| Your list | Deine Liste | ARB `firstSaved` |
| See optional Premium plans | Optionale Premium-Angebote ansehen | needs Legal check |
| Snacklist Premium is active! | Snacklist Premium ist aktiv! | needs Legal check |
| On a new phone, use Restore purchases with the same Apple / Google account. | Auf einem neuen Gerät kannst du mit demselben Apple-/Google-Konto deine Käufe wiederherstellen. | needs Legal check |
| Go to my list | Zu meiner Liste | needs Legal check |
| Share as text | Als Text teilen | needs Legal check |
| Preview only · | Nur Vorschau · | needs Legal check |
| Setup not saved | Auswahl nicht gespeichert | needs Legal check |
| Editable list | Bearbeitbare Liste | needs Legal check |
| Start with dinner or groceries. Edit the list before choosing whether to connect an assistant. The comparison uses tomato pasta, two items at home and one store. | Mit einem Gericht oder Artikeln starten. Erst die Liste bearbeiten, dann über den Assistenten entscheiden. Der Vergleich nutzt Tomatenpasta, zwei Vorräte und einen Laden. | needs Legal check |
| No items yet | Noch keine Artikel | needs Legal check |
| + Add | + Hinzufügen | needs Legal check |
| Other store | Anderer Laden | needs Legal check |
| Add store | Laden hinzufügen | ARB `storeAdd` |
| Could not change saved preferences on this device. | Gespeicherte Einstellungen auf diesem Gerät konnten nicht geändert werden. | needs Legal check |
| Move to store | Zu einem Laden verschieben | needs Legal check |
| No account needed. Without sign-in, your list stays only on this device. Restore purchases with your Apple or Google account, or sign in later to back up the list. | Kein Konto nötig. Ohne Anmeldung bleibt deine Liste nur auf diesem Gerät. Käufe wiederherstellen geht mit deinem Apple- oder Google-Konto. Melde dich später an, um die Liste zu sichern. Alle Preise inkl. MwSt. | Legal review at d44dc427, exact recovery note |
| Your previous subscription keeps billing until you cancel it. | Dein bisheriges Abo wird bis zur Kündigung weiter abgerechnet. | needs Legal check |
| Setup saved on this device | Auswahl auf diesem Gerät gespeichert | needs Legal check |
| Clear saved preferences | Gespeicherte Einstellungen löschen | needs Legal check |
| Yearly | Jährlich | ARB `premiumYearlyTitle` |
| Monthly | Monatlich | ARB `premiumMonthlyTitle` |
| Lifetime | Lifetime | ARB `premiumLifetimeTitle` |
| About {value} per month, billed yearly. | Rechnerisch rund {value} pro Monat, abgerechnet jährlich. | needs Legal check |
| One-time payment. Does not renew. | Einmalzahlung. Keine Verlängerung. | needs Legal check |
| Lists, sharing, Siri and Alexa are free. | Listen, Teilen, Siri und Alexa sind kostenlos. | needs Legal check |
| Add an item first. | Füge zuerst einen Artikel hinzu. | needs Legal check |
| Use the sample code 246810. | Nutze den Beispielcode 246810. | needs Legal check |
| Nothing here yet. | Noch keine Artikel. | needs Legal check |
| Restore purchases | Käufe wiederherstellen | needs Legal check |
| Continue free | Weiter kostenlos nutzen | needs Legal check |
| What do you need? | Was brauchst du? | ARB `addFieldHint` |
| Where do you shop? | Wo kaufst du ein? | needs Legal check |
| Already at home? | Schon zu Hause? | needs Legal check |

## App strings reused verbatim

| English | Deutsch | Source or review status |
| --- | --- | --- |
| Shopping list | Einkaufsliste | ARB `listMain` |
| What do you need? | Was brauchst du? | ARB `addFieldHint` |
| Continue | Weiter | ARB `onboardingNext` |
| Done | Fertig | ARB `done` |
| Join with a code | Mit Code beitreten | ARB `joinWithCode` |
| Subscribe yearly · {price} | Jährlich abschließen · {price} | ARB `premiumBuyYearly` |
| Subscribe monthly · {price} | Monatlich abonnieren · {price} | ARB `premiumBuyMonthly` |
| Buy Lifetime · {price} | Lifetime kaufen · {price} | ARB `premiumBuyLifetime` |
| Buy anyway | Trotzdem kaufen | ARB `premiumBuyAnyway` |
| Renews automatically every year until you cancel. You can cancel at any time in your app store; Premium then stays active until the end of the paid year. | Verlängert sich jedes Jahr automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Jahres aktiv. | ARB `premiumRenewal` |
| {price} per month. Renews automatically every month until you cancel. You can cancel at any time in your app store; Premium then stays active until the end of the paid month. | {price} pro Monat. Verlängert sich jeden Monat automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Monats aktiv. | ARB `premiumMonthlyRenewal` |
| You already have a subscription. It keeps running and being billed after the one-time purchase until it is cancelled; the rest of the paid period isn't refunded automatically. You can cancel it in [Manage subscription]. Snacklist can't cancel it. | Du hast schon ein Abo. Es läuft nach dem Einmalkauf weiter und wird weiter abgerechnet, bis es gekündigt wird; der restliche bezahlte Zeitraum wird nicht automatisch erstattet. Du kannst es unter [Abo verwalten] kündigen. Snacklist kann das Abo nicht kündigen. | ARB `premiumLifetimeWhileYearlySubscriber` |
| Subscription | Abo | ARB `premiumBillingTitle` |
| Cancel | Abbrechen | ARB `cancel` |

## Retired OB-W wording

The old price templates used an empty currency suffix at 07004db6 and
“ USD” at a34ce01e. The old Lifetime amount in English changed from
$149.99 to $49.99 USD. These strings are retained for audit only.

| English | Deutsch | Source or review status |
| --- | --- | --- |
| Removing {value} already at home | {value} Vorräte streichen | needs Legal check (07004db6) |
| Setting up | Läden einrichten · | needs Legal check (07004db6) |
| Building your editable list | Bearbeitbare Liste erstellen | needs Legal check (07004db6) |
| No account needed to buy. Your purchase is linked to your Apple / Google account — tap Restore purchases on a new phone anytime. Sign in later if you want to back up your list and sync across devices. | Kein Konto zum Kaufen nötig. Dein Kauf ist mit deinem Apple-/Google-Konto verknüpft — auf einem neuen Gerät jederzeit per Käufe wiederherstellen abrufbar. Melde dich später an, um deine Liste zu sichern und auf mehreren Geräten zu nutzen. | needs Legal check (07004db6) |
| One-time payment (yours to keep) · $149.99 | Einmalig zahlen (dauerhaft) · 149,99 EUR | needs Legal check (07004db6) |
| Optional: Connect ChatGPT or Claude | Optional: Mit ChatGPT oder Claude verbinden | needs Legal check (07004db6) |
| “Add pasta & tomatoes to my Snacklist” | „Setz Pasta & Tomaten auf meine Snacklist“ | needs Legal check (a34ce01e) |
| appears straight on your shared list via MCP. | landet direkt auf deiner Liste (per MCP). | needs Legal check (07004db6) |
| Lists, stores, sharing, Siri & Alexa stay free — no ads. | Listen, Läden, Teilen, Siri & Alexa bleiben dauerhaft kostenlos — ohne Werbung. | needs Legal check (a34ce01e) |
| Your list stays private on Snacklist; an external AI assistant only sees it if you choose to connect one. | Deine Liste bleibt privat bei Snacklist; ein externer KI-Assistent hat nur Zugriff, wenn du ihn selbst verbindest. | needs Legal check (a34ce01e) |
| AI service sold separately. | KI-Dienst separat erhältlich. Preise inkl. MwSt. | needs Legal check (07004db6) |
| Back up list & keep it updated across devices | Liste sichern & auf allen Geräten aktuell halten | needs Legal check (07004db6) |
| Connect ChatGPT or Claude | ChatGPT oder Claude verbinden | needs Legal check (07004db6) |
| + Add my own store | + Eigenen Laden hinzufügen | needs Legal check (07004db6) |
| Share as text right away, or sign in later for live sync | Sofort als Text teilen oder später anmelden, damit alle Änderungen direkt sehen. | needs Legal check (07004db6) |
| Save store & household setup on this device for future suggestions (optional) | Laden- & Haushaltsauswahl auf diesem Gerät für spätere Vorschläge merken (freiwillig) | needs Legal check (a34ce01e) |
| Declining keeps your full list. | Ohne Speichern bleibt deine Liste komplett erhalten. | needs Legal check (a34ce01e) |
| You can now connect ChatGPT or Claude to update your list. | Du kannst jetzt ChatGPT oder Claude verbinden und so deine Liste ändern. | needs Legal check (a34ce01e) |
| Setup saved · demo | Auswahl gespeichert · Demo | needs Legal check (a34ce01e) |
| Move {value} to {value} | {value} zu {value} verschieben | needs Legal check (a34ce01e) |
| Share as text right away (free), or sign in anytime for a live list you both edit together. | Sofort kostenlos als Text teilen — oder jederzeit anmelden für eine Live-Liste, die ihr gemeinsam bearbeitet. | needs Legal check (d44dc427) |
| Connect ChatGPT or Claude directly to your list | ChatGPT oder Claude direkt mit deiner Liste verbinden | needs Legal check (a34ce01e) |
| Purchase: linked to your Apple / Google account — tap Restore purchases on a new phone anytime. | Kauf: mit deinem Apple-/Google-Konto verknüpft — auf einem neuen Handy jederzeit über „Käufe wiederherstellen“ abrufbar. | needs Legal check (a34ce01e) |
| List: signed in for backup and sync. | Liste: für Sicherung und Synchronisierung angemeldet. | needs Legal check (a34ce01e) |
| List: stays on this phone until you sign in to back it up. | Liste: bleibt auf diesem Handy, bis du dich zum Sichern anmeldest. | needs Legal check (a34ce01e) |
| No account needed to buy. | Kein Konto zum Kaufen nötig. | needs Legal check (a34ce01e) |
| $3.99 USD / month | Monatlich · 3,99 EUR/Monat | needs Legal check (a34ce01e) |
| appears straight on your list. | landet direkt auf deiner Liste. | needs Legal check (a34ce01e) |
| AI service sold separately. Shown in USD; your App Store shows your local currency. | KI-Dienst separat erhältlich. Preise inkl. MwSt. | needs Legal check (a34ce01e) |
| Works out to about $2.08{value}/month, billed yearly | Rechnerisch rund 2,08 EUR pro Monat, abgerechnet jährlich | needs Legal check (a34ce01e) |
| $24.99{value} today. Renews automatically at $24.99{value} each year. | Heute 24,99 EUR. Verlängert sich automatisch für 24,99 EUR pro Jahr. | needs Legal check (a34ce01e) |
| $3.99{value} today. Renews automatically at $3.99{value} each month. | Heute 3,99 EUR. Verlängert sich automatisch für 3,99 EUR pro Monat. | needs Legal check (a34ce01e) |
| Pay {value} once today. No renewal. | Heute einmalig 149,99 EUR. Keine Verlängerung. | needs Legal check (a34ce01e) |
| Subscribe yearly · $24.99{value} | Zahlungspflichtig abonnieren · 24,99 EUR/Jahr | needs Legal check (a34ce01e) |
| Subscribe monthly · $3.99{value} | Zahlungspflichtig abonnieren · 3,99 EUR/Monat | needs Legal check (a34ce01e) |
| Use a compatible AI assistant or the Snacklist API to access your list where available. External AI is separate and optional. To connect an assistant, sign in and approve access. Check that your assistant’s plan supports list updates. | Wo verfügbar, kannst du über einen kompatiblen KI-Assistenten oder die Snacklist-API auf deine Liste zugreifen. Externe KI ist separat und freiwillig. Um einen Assistenten zu verbinden, melde dich an und erlaube den Zugriff. Prüfe, ob dein KI-Tarif Listenänderungen unterstützt. | needs Legal check (legacy variants) |
| German store prices | Preise im deutschen Store | needs Legal check (legacy variants) |
| $24.99 USD / year | Jährlich · 24,99 EUR/Jahr | needs Legal check (a34ce01e) |
| $49.99 USD one-time | Einmalig zahlen (dauerhaft) · 149,99 EUR | needs Legal check (a34ce01e) |
| Buy once · $49.99 USD | Zahlungspflichtig kaufen · 149,99 EUR | needs Legal check (a34ce01e) |
| Buy Lifetime · $149.99 | Zahlungspflichtig kaufen · 149,99 EUR | needs Legal check (07004db6) |
| No trial | Ohne Probezeit | needs Legal check (a34ce01e) |
| One payment, no subscription | Einmalzahlung ohne Abo | needs Legal check (a34ce01e) |
| Cancel in App Store subscriptions at least 24 hours before renewal. | Mindestens 24 Stunden vor Verlängerung im App Store unter „Abos“ kündigen. | needs Legal check (a34ce01e) |
| Example price | Beispielpreis | retired with v4 pricing correction |
| Includes example prices. Plans may vary by store. | Enthält Beispielpreise. Tarife können je nach Store variieren. | retired with v4 pricing correction |
| A text copy won’t update. Sign in to edit a live list together. | Eine Textkopie bleibt unverändert. Melde dich an, um eine Live-Liste gemeinsam zu bearbeiten. | needs Legal check · retired in v5 |
| With Premium, you can ask Claude to add groceries to your list. Sign in to Snacklist and allow access to connect Claude. External AI is separate and optional. | Mit Premium kannst du Claude bitten, Artikel auf deine Liste zu setzen. Melde dich bei Snacklist an und erlaube den Zugriff, um Claude zu verbinden. Externe KI ist separat und freiwillig. | needs Legal check · retired in v5 |
| No store selected | Kein Laden ausgewählt | needs Legal check · retired in v5 |
| Tap to cross off. Tap again to undo. | Zum Streichen antippen. Nochmals tippen macht es rückgängig. | needs Legal check · retired in v5 |
| Sign in | Anmelden | ARB `signInTitle` · retired in v5 |
| Signed in | Angemeldet | needs Legal check · retired in v5 |
| Removing {count} pantry item(s) | {count} Vorrat/Vorräte streichen | needs Legal check · retired in v5 |
| Preparing {count} item(s) | {count} Artikel vorbereiten | needs Legal check · retired in v5 |
| Grouping items under | Artikel zuordnen zu | needs Legal check · retired in v5 |
| Setting up your editable list | Bearbeitbare Liste erstellen | needs Legal check · retired in v5 |
| Save your stores, who shops and any starter meal on this device for better suggestions next time? Optional. Clear them in More anytime without changing your list. | Läden, wer einkauft und ggf. das gewählte Gericht für bessere Vorschläge beim nächsten Mal auf diesem Gerät speichern? Freiwillig. Unter Mehr kannst du die Einstellungen jederzeit löschen. Deine Liste bleibt erhalten. | needs Legal check · retired in v5 |
| Save | Speichern | ARB `save` · retired in v5 |
| Don’t save | Nicht speichern | needs Legal check · retired in v5 |
| Up to 1,000 requests per account per day across assistants and API keys. Each assistant call counts. Resets at 00:00 UTC. Each API key allows 20 requests in a burst, refilling at 60 per minute. Create up to 50 items per request. | Bis zu 1.000 Anfragen pro Konto und Tag für Assistenten und API-Schlüssel zusammen. Jeder Assistentenaufruf zählt. Neustart um 00:00 UTC. Pro API-Schlüssel 20 Anfragen direkt hintereinander, danach kommen 60 pro Minute hinzu. Pro Anfrage bis zu 50 Artikel anlegen. | d44dc427, required usage limits retained · needs Legal check · retired in v5 |
