# OB-W v4 internal review

Frozen design at `c38e6bf349a1b9e96a2a11892818a3168bfdebbb`. See `prototypes/src-ob/winner.js`,
`phone.js` and `LEGAL-COPY.md` at that revision. This draft has no rollout.
Keep the PostHog condition `is_internal = true`. The client checks both
`Analytics.internalNow` and `Flags.isOn('onboarding-ob-w')` at signed-out
entry. Existing drafts continue through the existing steps. Consent text
remains at 2027-01-01. No setup answer goes to PostHog.

## Simulator

On a clean iPhone simulator with Flutter 3.50.0, from the repository root,
run `cd app && flutter run --debug -d "$UDID" --dart-define=FLAGS_ON=onboarding-ob-w`.
Set UDID to the booted simulator identifier. Leave POSTHOG_HOST unset.
For a recorded walkthrough run `bash scripts/ios/ob-sim-test.sh` on macOS
with Xcode, Python 3 and Flutter on PATH. Set SNACKLIST_REPO if the checkout
is outside /workspace/snacklist. This creates a fresh simulator and a detached
worktree under the printed output folder. The walkthrough uses the real
debug app and stops short of transactions. An unconfigured store can show
unavailable. Sandbox purchasing requires the ordinary build's purchase
switch, platform key and store products.

## Data and purchase boundaries

The guest list keeps item text, purchased state, store headings and moves on
the device. Only **Save** records suggestion preferences. The optional record
has stores, a household choice and at most one starter meal. **More** can
remove it. Backup copies shopping rows to a private list after sign-in.
The separate device list remains on the phone. A text share sends a static
copy through the system share sheet. Joining uses the real invitation flow.

StoreKit or Play Billing supplies localized prices after a plans request.
Buy and Restore alone configure RevenueCat. An anonymous customer passes
no custom ID and skips the account RPC. A cached identified customer blocks
guest purchases to avoid charging under another identity. The purchase
result uses RevenueCat's active products. Verify sandbox restore, identity
changes, existing subscriptions and server reconciliation before any rollout.
No tester grant or account transfer is promised.

## Bilingual inventory

These are the strings directly used by the new screens, including shared
purchase controls. Existing sign-in, invitation and account screens keep
their own copy. Prices and counts are runtime substitutions. The two columns
below reproduce the ARB values, including punctuation.

### Legal recovery note and unchanged MP-05 renewals

| ARB key | DE | EN |
| --- | --- | --- |
| `obNote` | Kein Konto nötig. Ohne Anmeldung bleibt deine Liste nur auf diesem Gerät. Käufe wiederherstellen geht mit deinem Apple- oder Google-Konto. Melde dich später an, um die Liste zu sichern. Alle Preise inkl. MwSt. | No account needed. Without sign-in, your list stays only on this device. Restore purchases with your Apple or Google account, or sign in later to back up the list. |
| `premiumMonthlyRenewal` | {price} pro Monat. Verlängert sich jeden Monat automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Monats aktiv. | {price} per month. Renews automatically every month until you cancel. You can cancel at any time in your app store; Premium then stays active until the end of the paid month. |
| `premiumRenewal` | Verlängert sich jedes Jahr automatisch, bis du kündigst. Du kannst jederzeit im Store kündigen; Premium bleibt dann bis zum Ende des bezahlten Jahres aktiv. | Renews automatically every year until you cancel. You can cancel at any time in your app store; Premium then stays active until the end of the paid year. |

### New ARB copy requiring Legal review, including the verbatim v4 section 7 limits

| ARB key | DE | EN |
| --- | --- | --- |
| `obActive` | Snacklist Premium ist aktiv! | Snacklist Premium is active! |
| `obAvocado` | Avocado | Avocado |
| `obBackup` | Anmelden und Liste auf allen Geräten sichern | Sign in to back up & sync |
| `obBuild` | Bearbeitbare Liste erstellen | Setting up your editable list |
| `obClear` | Gespeicherte Einstellungen löschen | Clear saved preferences |
| `obCopy` | Eine Textkopie bleibt unverändert. Melde dich an, um eine Live-Liste gemeinsam zu bearbeiten. | A text copy won’t update. Sign in to edit a live list together. |
| `obCross` | Zum Streichen antippen. Nochmals tippen macht es rückgängig. | Tap to cross off. Tap again to undo. |
| `obDinner` | Ein Gericht planen | Plan a dinner |
| `obEmpty` | Noch keine Artikel | No items yet |
| `obError` | Gespeicherte Einstellungen auf diesem Gerät konnten nicht geändert werden. | Could not change saved preferences on this device. |
| `obFamily` | Mit Partner oder Familie | With partner or family |
| `obFree` | Deine Liste bleibt kostenlos. Zum Ausprobieren brauchst du kein Konto. | Your list stays free. No account needed to try it. |
| `obGroceries` | Direkt Artikel wählen | Start with groceries |
| `obGroup` | Nach Laden gruppiert | Grouped by store |
| `obGrouping` | Artikel nach Laden sortieren | Grouping items by store |
| `obHome` | Schon zu Hause? | Already at home? |
| `obJoin` | Mit Einladungscode beitreten | Join a shared list with a code |
| `obLimits` | Bis zu 1.000 Anfragen pro Konto und Tag für Assistenten und API-Schlüssel zusammen. Jeder Assistentenaufruf zählt. Neustart um 00:00 UTC. Pro API-Schlüssel 20 Anfragen direkt hintereinander, danach kommen 60 pro Minute hinzu. Pro Anfrage bis zu 50 Artikel anlegen. | Up to 1,000 requests per account per day across assistants and API keys. Each assistant call counts. Resets at 00:00 UTC. Each API key allows 20 requests in a burst, refilling at 60 per minute. Create up to 50 items per request. |
| `obMove` | Zu einem Laden verschieben | Move to store |
| `obNone` | Kein Laden ausgewählt | No store selected |
| `obOnce` | Einmalzahlung. Keine Verlängerung. | One-time payment. Does not renew. |
| `obOther` | Anderer Laden | Other store |
| `obPasta` | Nudeln | Pasta |
| `obPlans` | Optionale Premium-Angebote ansehen | See optional Premium plans |
| `obPrepare` | Artikel vorbereiten | Preparing your items |
| `obRemove` | Vorräte streichen | Removing pantry items |
| `obRestore` | Käufe wiederherstellen | Restore purchases |
| `obSalt` | Salz | Salt |
| `obSave` | Läden, wer einkauft und ggf. das gewählte Gericht für bessere Vorschläge beim nächsten Mal auf diesem Gerät speichern? Freiwillig. Unter Mehr kannst du die Einstellungen jederzeit löschen. Deine Einkaufsliste bleibt auch erhalten, wenn du diese Einstellungen nicht speicherst. | Save your stores, who shops and any starter meal on this device for better suggestions next time? Optional. Clear them in More anytime. Your shopping list stays even if you don’t save these preferences. |
| `obShare` | Als Text teilen | Share as text |
| `obSkip` | Nicht speichern | Don’t save |
| `obSolo` | Nur ich | Just me |
| `obStart` | Starte deine Liste | Start your list |
| `obStore` | Ladenname | Store name |
| `obStores` | Aldi,REWE,Edeka,Lidl,dm | Trader Joe’s,Costco,Walmart,Tesco,Aldi |
| `obToast` | Avocadotoast | Avocado toast |
| `obTomatoPasta` | Tomatenpasta | Tomato pasta |
| `obWhere` | Wo kaufst du ein? | Where do you shop? |
| `obWho` | Wer kauft ein? | Who shops? |
| `obWriteError` | Die Liste konnte auf diesem Gerät nicht gespeichert werden. | Couldn’t save the list on this device. |

### Existing ARB values reused verbatim

| ARB key | DE | EN |
| --- | --- | --- |
| `addButton` | Hinzufügen | Add |
| `addFieldHint` | Was brauchst du? | What do you need? |
| `cancel` | Abbrechen | Cancel |
| `delete` | Löschen | Delete |
| `done` | Fertig | Done |
| `firstBack` | Zurück zur Liste | Back to my list |
| `firstBananas` | Bananen | Bananas |
| `firstBread` | Brot | Bread |
| `firstConnect` | Mit Snacklist Premium kann deine eigene kompatible KI fehlende Zutaten direkt aus dem Chat hinzufügen. | With Snacklist Premium, your own compatible AI assistant can add missing ingredients straight from your chat. |
| `firstEggs` | Eier | Eggs |
| `firstSaved` | Deine Liste | Your list |
| `imprint` | Impressum | Imprint |
| `later` | Später | Later |
| `lifetimeCanceled` | Kauf abgebrochen. | Purchase canceled. |
| `lifetimeNothingRestored` | Kein früherer Kauf gefunden. | No earlier purchase found. |
| `lifetimePending` | Wartet auf Bestätigung | Waiting for approval |
| `lifetimeStoreFailed` | Der Kauf hat nicht geklappt ({code}). | The purchase didn't go through ({code}). |
| `lifetimeStoreOffline` | Der Store ist gerade nicht erreichbar. Prüfe die Verbindung. | The store can't be reached right now. Check your connection. |
| `lifetimeUsedElsewhere` | Dieser Kauf gehört zu einem anderen Konto oder zu einem früheren Haushalt und bleibt dort. Hier schaltet er nichts frei. | This purchase belongs to another account or to an earlier household and stays there. It unlocks nothing here. |
| `listMain` | Einkaufsliste | Shopping list |
| `marketInviteSync` | Melde dich an, damit die geteilte Liste für alle aktuell bleibt. | Sign in to keep the shared list in sync. |
| `marketStarterMilk` | Milch | Milk |
| `marketStarterOil` | Olivenöl | Olive oil |
| `marketStarterPaste` | Zahnpasta | Toothpaste |
| `onboardingNext` | Weiter | Continue |
| `premiumAppleEulaLink` | Lizenzvertrag von Apple (EULA) | Apple’s License Agreement (EULA) |
| `premiumBillingTitle` | Abo | Subscription |
| `premiumBuyAnyway` | Trotzdem kaufen | Buy anyway |
| `premiumBuyLifetime` | Lifetime kaufen · {price} | Buy Lifetime · {price} |
| `premiumBuyMonthly` | Monatlich abonnieren · {price} | Subscribe monthly · {price} |
| `premiumBuyYearly` | Jährlich abschließen · {price} | Subscribe yearly · {price} |
| `premiumContinueFree` | Kostenlos weiter | Continue free |
| `premiumDemoTomatoes` | Tomaten | Tomatoes |
| `premiumDetails` | Details | Details |
| `premiumLifetimeTitle` | Lifetime | Lifetime |
| `premiumLifetimeWhileYearlySubscriber` | Du hast schon ein Abo. Es läuft nach dem Einmalkauf weiter und wird weiter abgerechnet, bis es gekündigt wird; der restliche bezahlte Zeitraum wird nicht automatisch erstattet. Du kannst es unter [Abo verwalten] kündigen. Snacklist kann das Abo nicht kündigen. | You already have a subscription. It keeps running and being billed after the one-time purchase until it is cancelled; the rest of the paid period isn't refunded automatically. You can cancel it in [Manage subscription]. Snacklist can't cancel it. |
| `premiumMonthlyTerms` | Snacklist Premium monatlich, zuerst für 1 Monat. Danach verlängert sich das Abo automatisch, bis du kündigst. Bezahlt wird über dein Apple- bzw. Google-Konto, bei der Bestätigung des Kaufs und bei jeder Verlängerung. Du kannst jederzeit kündigen; Premium bleibt dann bis zum Ende des bezahlten Monats aktiv. Verwalten und kündigen kannst du das Abo in den Abo-Einstellungen des App Store bzw. von Google Play. | Snacklist Premium monthly, first for 1 month. After that the plan renews automatically until you cancel. Your Apple or Google account is charged when you confirm the purchase and at every renewal. You can cancel at any time; Premium then stays active until the end of the paid month. You can manage and cancel the plan in the App Store's or Google Play's subscription settings. |
| `premiumMonthlyTitle` | Monatlich | Monthly |
| `premiumOneTime` | einmalig | one-time |
| `premiumPerMonth` | pro Monat | per month |
| `premiumPerYear` | pro Jahr | per year |
| `premiumPrivacyLink` | Datenschutzerklärung | Privacy policy |
| `premiumRequires` | KI-Assistent nicht enthalten. | AI assistant not included. |
| `premiumTermsLink` | Nutzungsbedingungen | Terms of Use |
| `premiumTitle` | Snacklist Premium | Snacklist Premium |
| `premiumUnavailable` | Snacklist Premium ist gerade nicht verfügbar. | Snacklist Premium is not available right now. |
| `premiumWithVat` | {period}, inkl. MwSt. | {period}, incl. VAT |
| `premiumYearlyMonthlyCost` | Rechnerisch rund {price} pro Monat, abgerechnet jährlich. | Equivalent to about {price} per month, billed yearly. |
| `premiumYearlyTerms` | Snacklist Premium jährlich, zuerst für 1 Jahr. Danach verlängert sich das Abo automatisch, bis du kündigst. Bezahlt wird über dein Apple- bzw. Google-Konto, bei der Bestätigung des Kaufs und bei jeder Verlängerung. Du kannst jederzeit kündigen; Premium bleibt dann bis zum Ende des bezahlten Jahres aktiv. Verwalten und kündigen kannst du das Abo in den Abo-Einstellungen des App Store bzw. von Google Play. | Snacklist Premium yearly, first for 1 year. After that the plan renews automatically until you cancel. Your Apple or Google account is charged when you confirm the purchase and at every renewal. You can cancel at any time; Premium then stays active until the end of the paid year. You can manage and cancel the plan in the App Store's or Google Play's subscription settings. |
| `premiumYearlyTitle` | Jährlich | Yearly |
| `privacy` | Datenschutz | Privacy |
| `retry` | Erneut versuchen | Try again |
| `save` | Speichern | Save |
| `signInTitle` | Anmelden | Sign in |
| `storeAdd` | Laden hinzufügen | Add store |
| `tabMore` | Mehr | More |
