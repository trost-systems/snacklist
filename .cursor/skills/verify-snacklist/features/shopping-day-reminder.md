# Shopping-day reminder (weekday fallback)

> **Independent lists pilot, off by default.** If a shopper loses their default list, reminders pause. Choosing a new default resumes the saved schedule for that list. A list they were invited to never takes over automatically.
>
> **Last verified for the pilot.** 19 December 2026, code version 98c82a5a, database and picker tests. The existing experience is described below.

Under Mehr → Benachrichtigungen & Erinnerungen (job 463, renamed in job 472; it was in Einstellungen before), in iPhone and Android builds with push, a section „Einkaufstag-Erinnerung“ / "Shopping-day reminder" shows one chip per weekday. The evening before each picked day, at 19:00 in the phone's time zone, the user gets the push „Morgen ist Einkaufstag“ / "Shopping day tomorrow" with „5 Artikel stehen auf der Liste. Schau kurz rein.“ / "5 items on the list. Have a quick look." (the open items of their default household's default list, never their names). A tap on the push opens that list. The days belong to the person, not the household. No day picked means off, which is everyone's start. The [release settings](../../../../releases/flags.json) enable both reminder flags. On a supported phone the [shopping reminders](./shopping-reminders.md) editor takes precedence. The weekday controls are the fallback when that editor is unavailable and `push-shopping-day` is on. The web app has neither editor. Saving weekday choices replaces all the person’s reminders with day-before reminders at 19:00.

**Internal Market preview.** Use a disposable test schedule with only the weekday service enabled. At 320 px with double-size German text select „Mo“ and „So“. Check both marks remain in place and the accessible buttons read „Montag“ / “Monday” and „Sonntag“ / “Sunday”, both selected. A weekday tap saves immediately. Last verified on 21 December 2026 at local commit `fc0e2722` in Flutter widgets with a simulated phone service.

## Sub-features

- `sd-chips` seven chips under the hint „Wähle deine Einkaufstage. Am Abend davor um 19 Uhr in der Zeitzone deines Geräts schickt Snacklist dir einen Hinweis aufs Handy.“; each chip shows the short day name („Mo“, "Mon") and is read out as the full name („Montag“, "Monday"). A tap picks or unpicks a day and saves at once.
- `sd-permission` the first pick asks the phone for notification permission; a refusal leaves the day unpicked with the snackbar „Mitteilungen sind für Snacklist ausgeschaltet. Schalte sie in den Einstellungen deines Handys ein.“; a failed save puts the chips back and shows „Die Änderung konnte nicht gespeichert werden.“ / "The change could not be saved."
- `sd-push-off` with push off on this phone since (signed out and in, permission withdrawn), the chips show no day picked, though the saved days stay for the next pick.
- `sd-when` the push comes between 19:00 and 19:29 local on the day before a picked weekday, at most once that evening; a day picked after 19:00 does not ping the same evening. The clock follows the phone's time zone over daylight saving; the app saves the zone and the app language again when the page opens.
- `sd-text` the text in the person's app language (German, else English); with no open item: „Schau kurz auf die Liste.“ / "Have a quick look at the list."
- `sd-last-type` unpicking the last day while the household add alert ([household-add-alert](./household-add-alert.md)) is off takes this phone off push, as signing out does; while that alert is on the phone stays registered.
- `sd-export` each picked day is one reminder in Mehr → Konto → „Meine Daten exportieren“ under `shopping_reminders` ([account-deletion](./account-deletion.md)).

## How to get to it (user POV)

- Mehr → „Benachrichtigungen & Erinnerungen“ / "Notifications & Reminders" (`/more/notifications`, the row below Einstellungen) → „Einkaufstag-Erinnerung“ / "Shopping-day reminder", below the household-add switches when those show. Phone apps only, with `push-shopping-day` on and the scheduled reminders editor absent. A tap moves a chip at once; a save the server refuses puts it back with „Die Änderung konnte nicht gespeichert werden.“, refused notifications with the blocked notice. A second tap while the first saves is kept and saved after it.

## Driving it with Playwright

Preconditions: none on the web. The web build has no push service, so the section never shows there, even with `VH_DEFINES="FLAGS_ON=push-shopping-day"`: More's „Benachrichtigungen & Erinnerungen“ row and page are there on every build (job 479) and hold only the name switch on the web.

- Web control: on a plain launch and with `FLAGS_ON=push-shopping-day`, Mehr → „Benachrichtigungen & Erinnerungen“ holds only the name switch and no „Einkaufstag-Erinnerung“ (`getByText('Einkaufstag-Erinnerung')` count 0, as `journeys/more-help.mjs` checks). Driven 2026-11-28 on 15145842 (vmaint-20261128, `journeys/more-help.mjs`, DE and EN), plain launch and with the three push flags. Before job 479 a plain launch had no row. Driven 2026-11-27 on 72516831 on a plain launch (no row; `/more/notifications` opens Mehr) and with `FLAGS_ON=push-household-add` (the page holds only the name switch, no weekday chips). Earlier, 2026-11-23 on d023441d, also with `FLAGS_ON=push-household-add,push-shopping-day`, in the layout before #726: Einstellungen showed Darstellung, Sprache and „Mitteilungen“ with only the name switch (since #726 that switch is on More's own „Mitteilungen“ page).
- The rules run in SQL: `supabase/tests/shopping_day_reminder.test.sql` (`supabase test db`: due window, DST, once per evening, the text). The section's widget: `app/test/settings/shopping_day_test.dart`.
- The send path is `public.shopping_day_run` through pg_net to the `push` function, every 10 minutes by pg_cron once the switch is on (docs/PUSH.md, "Shopping-day reminder").

## Gotchas

- Delivery requires the server switch `push_shopping_day` and phone permission. Seeing the controls alone cannot prove delivery.
- The push needs Firebase in the build (`docs/PUSH.md`); widget tests simulate the controls. The push itself is unverified on a device.
- The days are per person, so a second device of the same person shows the same days, but only devices with push on get the reminder.
