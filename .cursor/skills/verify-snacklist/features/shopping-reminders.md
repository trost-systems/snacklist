# Shopping reminders

**Internal OB-R2 pilot (off).** With `push-shopping-reminders`, skip after the answer question or pick the shopping day, offset and time. Remind me asks signed-in shoppers for permission. Refusing creates no reminder. Guests can save a draft without Firebase or permission. Signed-in delivery requires a configured push build. Try signing in to activate it, then edit under More → Notifications & Reminders. Delivery needs permission and a successful save. Last verified in Flutter tests on 2 January 2027 against `010e6de3`.

**Market.** In dark Berry, choose a day, open the dial and switch to typing. Check the selected hour, minutes and AM/PM control use the current colours. Enter 6:30 PM. Check that OK returns to the editor and only Save writes the reminder.

> **List access.** If a shopper loses their default list, reminders pause. Choosing a new default resumes the saved schedule for that list. A list they were invited to never takes over automatically.
>
> **Earlier verification.** 19 December 2026, code version 98c82a5a, database and picker tests.

Under Mehr → „Benachrichtigungen & Erinnerungen“ / "Notifications & Reminders", in iPhone and Android builds with push, a card lists the person's reminders; its first row is the title „Einkaufserinnerungen“ / "Shopping reminders" (a heading for screen readers, key `reminders-title`; inside the card since job 500, a section label above it before). Each is a shopping day, „Am Tag davor“ / "The day before" or „Am Einkaufstag“ / "On the day", and a time; the scheduled local time determines when the notification „Morgen ist Einkaufstag“ / "Shopping day tomorrow" (the day before) or „Heute ist Einkaufstag“ / "Shopping day today" (on the day) is due. It can include the count of open items. Reminders are per person; other household members never see them. No reminder means off, everyone's start. The [release settings](../../../../releases/flags.json) mark `push-shopping-reminders` as full and the policy hold as released. Sending needs the server switch `push_shopping_day` and phone permission. Where available this section replaces the [weekday chips](./shopping-day-reminder.md).

**Market.** Simulate a failed first read in the Flutter test. Expect „Deine Einkaufserinnerungen konnten nicht geladen werden.“ / “Couldn’t load your shopping reminders.” and no Add button. Tap „Erneut versuchen“ / “Try again” before the automatic retry after ten seconds. Check only one retry runs. On success add a reminder. Save stays disabled until you choose a weekday. Select „Samstag“ / “Saturday” and „Am Einkaufstag“ / “On the day”. Check the accessible label is the full weekday and the button is selected. The time stays on one line. The first write comes after „Speichern“ / “Save”. Reopen the row and delete it. Last verified on 21 December 2026 at local commit `fc0e2722` in Flutter widgets with a simulated reminder service.

## Sub-features

- `sr-empty` with none: the card's title, „Noch keine Erinnerung.“ and „Erinnerung hinzufügen“. No hint since job 500 (the Legal M4 text „Lege Erinnerungen für deine Einkaufstage an. …“ is gone from the app). Opening the page with no reminders asks nothing and saves nothing. With reminders saved and push on on this device, opening it quietly saves the device's time zone and the app's language again (for a person who moved); a device without push leaves them alone.
- `sr-sheet` „Erinnerung hinzufügen“ opens „Neue Erinnerung“: weekday chips (one day, none picked), „Wann“ with „Am Tag davor“ (picked) / „Am Einkaufstag“, „Uhrzeit“ 19:00 in five-minute steps (24 hours in German, the phone's setting in English). On iPhone a wheel (hour, minute, and AM/PM on a 12-hour clock) sits below the time; tapping the time opens the keyboard entry („Uhrzeit eingeben“, Flutter's own dialog). On Android tapping the time opens the Material clock dial with its keyboard toggle. A typed or dialled minute snaps to the nearest five within the hour (18:32 → 18:30, 18:58 → 18:55). „Nächste: …“ follows every change. Save is off until a day is picked; „Abbrechen“ stores nothing.
- `sr-save` Save shows the row at once (shopping day, „Am Tag davor, 19:00“, „Nächste: Fr., 27. Nov., 19:00“); the first Save asks for notification permission, a refusal takes the row back with „Mitteilungen sind für Snacklist ausgeschaltet. …“ and saves nothing.
- `sr-passed` saved at or after today's time: today is skipped and the snackbar says „Gespeichert. Heute ist 19:00 schon vorbei, die erste Erinnerung kommt am …“.
- `sr-duplicate` the same day, offset and time again: „Diese Erinnerung hast du schon.“ in the sheet; two different times on one shopping day are fine and both fire.
- `sr-cap` at 14 the add button is off and „Das sind 14 Erinnerungen, mehr geht nicht. …“ shows.
- `sr-edit` a row opens „Erinnerung bearbeiten“ with its values; Save changes it, „Löschen“ deletes it. A save or delete the server refuses goes back with „Die Änderung konnte nicht gespeichert werden.“
- `sr-last` deleting the last reminder turns reminders off; with the household-add alert off too the phone leaves push, as on sign-out.
- `sr-export` every reminder with all its fields is in „Meine Daten exportieren“ under `shopping_reminders`.

## How to get to it (user POV)

- Mehr → „Benachrichtigungen & Erinnerungen“ (`/more/notifications`, below Einstellungen) → the card „Einkaufserinnerungen“, below the household-add switches and the name switch. Phone apps only, only with the flag on.

## Driving it with Playwright

Preconditions: the web build has no push service. Use it to check the absence of controls. Use the Flutter fixtures for editing.

- Open `/more/notifications` on the web. Check that the name switch appears and `getByText('Einkaufserinnerungen')` finds nothing, even with `FLAGS_ON=push-shopping-reminders`.
- Widget tests: `app/test/more/market_personal_test.dart` (Market, including the manual retry), `app/test/settings/shopping_reminders_test.dart` (the ordinary editor) and `app/test/more/notifications_page_test.dart` (flag switching, the name switch on the same page, the alert switch alone creates no reminder). Goldens: `app/test/design/notifications_label_golden_test.dart`.
- SQL: `supabase/tests/shopping_reminders.test.sql` (one store, isolation, cap, duplicates, due times, DST, saved late, the 12 texts, export).

## Gotchas

- Saving the old weekday chips (flag off, or an old build) replaces every reminder of the person with day-before 19:00 ones.
- The scheduler checks every ten minutes. A 19:05 reminder can first be sent on the 19:10 run. Device delivery may be later.
- The wheel and the dial are widget-tested only (goldens `sr1-sheet-ios-*`, `sr1-time-dial-*`, `sr1-time-input-ios-*`): the web build never shows the section, and VoiceOver and TalkBack were not tried on a device.
- The push itself is unverified on a device (needs Firebase in the build, docs/PUSH.md).
