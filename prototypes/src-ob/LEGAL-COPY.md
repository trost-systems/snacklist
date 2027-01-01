# OB-W copy and pricing record

ARB means the same key in `app/l10n/app_en.arb` and `app/l10n/app_de.arb`.
The inventory covers the winner from 07004db6 through a34ce01e, d44dc427
and v4. Retired rows are historical only. Values in braces stand for
sample data, counts or store prices. Append future changes and retain old
wording in the retired section. A factual reference does not clear a translation.

## Store amounts

The price order is yearly, monthly and Lifetime. The final column divides
the yearly total by twelve and rounds to the nearest cent.

| Store | Yearly | Monthly | Lifetime | Per month |
| --- | --- | --- | --- | --- |
| DE | 24,99 € | 3,99 € | 149,99 € | 2,08 € |
| US | $24.99 | $3.99 | $149.99 | $2.08 |
| GB | £8.99 example | £3.49 example | £24.99 example | £0.75 example |
| AU | A$39.99 example | A$6.99 | A$229.99 example | A$3.33 example |

- At origin/main 4646a805, scripts/iap/product.ts expectedPrices and docs/PURCHASES.md
  confirm DE, US and AU monthly. DE uses the matching app/ios/Snacklist.storekit.
- GB yearly and Lifetime were observed in docs/PURCHASES.md at 6e912630
  (line 753). Current amounts are store-managed. GB monthly is illustrative.
  scripts/iap/price_drift_test.ts contains fixtures. No UK monthly target
  or live availability is inferred.
- AU yearly and Lifetime use the earlier App Store observation supplied in
  the round 5 brief. No current targets for these were found.
- docs/MCP.md and site/content/guides/en/claude.md describe list writes
  and approval. site/content/legal/support-en.md explains free features.
  The local draft is in app/lib/onboarding/onboarding_cubit.dart. Text
  sharing here is a simulated static copy. The last sentence of the Claude
  description reuses the external AI disclaimer from d44dc427.
- The optional preference prompt retains d44dc427 wording. The Save button stores
  only the selected stores, household choice and optional starterMeal.
  There is no analytics consent or consent version change.

## Round 5 · OB-W v4

| English | Deutsch | Source or review status |
| --- | --- | --- |
| A text copy won’t update. Sign in to edit a live list together. | Eine Textkopie bleibt unverändert. Melde dich an, um eine Live-Liste gemeinsam zu bearbeiten. | needs Legal check |
| With Premium, you can ask Claude to add groceries to your list. Sign in to Snacklist and allow access to connect Claude. External AI is separate and optional. | Mit Premium kannst du Claude bitten, Artikel auf deine Liste zu setzen. Melde dich bei Snacklist an und erlaube den Zugriff, um Claude zu verbinden. Externe KI ist separat und freiwillig. | needs Legal check |
| Your list stays free. No account needed to try it. | Deine Liste bleibt kostenlos. Zum Ausprobieren brauchst du kein Konto. | needs Legal check |
| Example price | Beispielpreis | needs Legal check |
| Includes example prices. Plans may vary by store. | Enthält Beispielpreise. Tarife können je nach Store variieren. | needs Legal check |
| Storefront | Store-Region | needs Legal check |

## Carried forward from earlier rounds

| English | Deutsch | Source or review status |
| --- | --- | --- |
| Try 246810 to preview a shared list. Joining simulates sign-in. | Mit 246810 öffnest du eine gemeinsame Liste. Die Anmeldung wird simuliert. | needs Legal check |
| No store selected | Kein Laden ausgewählt | needs Legal check |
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
| Tap to cross off. Tap again to undo. | Zum Streichen antippen. Nochmals tippen macht es rückgängig. | needs Legal check |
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
| Sign in | Anmelden | ARB `signInTitle` |
| Signed in | Angemeldet | needs Legal check |
| Setup not saved | Auswahl nicht gespeichert | needs Legal check |
| Editable list | Bearbeitbare Liste | needs Legal check |
| Start with dinner or groceries. Edit the list before choosing whether to connect an assistant. The comparison uses tomato pasta, two items at home and one store. | Mit einem Gericht oder Artikeln starten. Erst die Liste bearbeiten, dann über den Assistenten entscheiden. Der Vergleich nutzt Tomatenpasta, zwei Vorräte und einen Laden. | needs Legal check |
| Removing {count} pantry item(s) | {count} Vorrat/Vorräte streichen | needs Legal check |
| Preparing {count} item(s) | {count} Artikel vorbereiten | needs Legal check |
| Grouping items under | Artikel zuordnen zu | needs Legal check |
| Setting up your editable list | Bearbeitbare Liste erstellen | needs Legal check |
| No items yet | Noch keine Artikel | needs Legal check |
| + Add | + Hinzufügen | needs Legal check |
| Other store | Anderer Laden | needs Legal check |
| Add store | Laden hinzufügen | ARB `storeAdd` |
| Could not change saved preferences on this device. | Gespeicherte Einstellungen auf diesem Gerät konnten nicht geändert werden. | needs Legal check |
| Move to store | Zu einem Laden verschieben | needs Legal check |
| No account needed. Without sign-in, your list stays only on this device. Restore purchases with your Apple or Google account, or sign in later to back up the list. | Kein Konto nötig. Ohne Anmeldung bleibt deine Liste nur auf diesem Gerät. Käufe wiederherstellen geht mit deinem Apple- oder Google-Konto. Melde dich später an, um die Liste zu sichern. Alle Preise inkl. MwSt. | Legal review at d44dc427, exact recovery note |
| Your previous subscription keeps billing until you cancel it. | Dein bisheriges Abo wird bis zur Kündigung weiter abgerechnet. | needs Legal check |
| Save your stores, who shops and any starter meal on this device for better suggestions next time? Optional. Clear them in More anytime without changing your list. | Läden, wer einkauft und ggf. das gewählte Gericht für bessere Vorschläge beim nächsten Mal auf diesem Gerät speichern? Freiwillig. Unter Mehr kannst du die Einstellungen jederzeit löschen. Deine Liste bleibt erhalten. | needs Legal check |
| Save | Speichern | ARB `save` |
| Don’t save | Nicht speichern | needs Legal check |
| Setup saved on this device | Auswahl auf diesem Gerät gespeichert | needs Legal check |
| Clear saved preferences | Gespeicherte Einstellungen löschen | needs Legal check |
| Yearly | Jährlich | ARB `premiumYearlyTitle` |
| Monthly | Monatlich | ARB `premiumMonthlyTitle` |
| Lifetime | Lifetime | ARB `premiumLifetimeTitle` |
| About {value} per month, billed yearly. | Rechnerisch rund {value} pro Monat, abgerechnet jährlich. | needs Legal check |
| One-time payment. Does not renew. | Einmalzahlung. Keine Verlängerung. | needs Legal check |
| Lists, sharing, Siri and Alexa are free. | Listen, Teilen, Siri und Alexa sind kostenlos. | needs Legal check |
| Up to 1,000 requests per account per day across assistants and API keys. Each assistant call counts. Resets at 00:00 UTC. Each API key allows 20 requests in a burst, refilling at 60 per minute. Create up to 50 items per request. | Bis zu 1.000 Anfragen pro Konto und Tag für Assistenten und API-Schlüssel zusammen. Jeder Assistentenaufruf zählt. Neustart um 00:00 UTC. Pro API-Schlüssel 20 Anfragen direkt hintereinander, danach kommen 60 pro Minute hinzu. Pro Anfrage bis zu 50 Artikel anlegen. | d44dc427, required usage limits retained · needs Legal check |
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
