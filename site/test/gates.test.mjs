import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildSite, guide, legal, record, REAL_FLAGS } from './helpers.mjs';

const PROD = { VERCEL_ENV: 'production' };
// Every `since` is out, so only the hold decides what renders.
const ALL_VERSIONS_LIVE = record(['9.9.9']);
const flags = (released) => {
  const data = JSON.parse(REAL_FLAGS);
  data.holds['native-siri'].released = released;
  return JSON.stringify(data);
};

// Claims only native Siri (App Intents, no Shortcut) makes true (Legal N-80).
const NATIVE_SIRI_WORDING = [
  'ohne eigenen Kurzbefehl',
  'Siri kennt Snacklist',
  'brauchst du keinen Kurzbefehl mehr',
  'Siri-Sätze anzeigen',
  'Snacklist, füge etwas hinzu',
  'Öffne meine Snacklist',
  'Möchtest du „Snacklist“ mit Siri benutzen',
  'with no shortcut of your own',
  'Siri knows Snacklist',
  "you don't need a Shortcut",
  'Show Siri phrases',
  'whether you want to use Snacklist with Siri',
  'Open my Snacklist',
];

// Everything a person or an agent can read: pages, Markdown twins, llms*.txt, sitemap, JSON-LD.
const siteText = (outDir) =>
  readdirSync(outDir, { recursive: true })
    .filter((f) => /\.(html|md|txt|xml|json)$/.test(f))
    .map((f) => [f, readFileSync(join(outDir, f), 'utf8')]);

const found = (outDir) =>
  siteText(outDir).flatMap(([file, text]) => NATIVE_SIRI_WORDING.filter((w) => text.includes(w)).map((w) => `${file}: ${w}`));

test('no native-Siri wording renders anywhere while the native-siri hold is not released', () => {
  const { outDir } = buildSite({ env: PROD, repo: { record: ALL_VERSIONS_LIVE, flags: flags(false) } });
  assert.deepEqual(found(outDir), []);
});

test('the same wording renders once native-siri is released, so the list above matches the real text', () => {
  const { outDir } = buildSite({ env: PROD, repo: { record: ALL_VERSIONS_LIVE, flags: flags(true) } });
  const files = new Set(found(outDir).map((hit) => hit.split(':')[0]));
  for (const file of ['support.html', 'en/support.html', 'de/anleitungen/siri-kurzbefehl.html', 'en/guides/siri-shortcut.html']) {
    assert.ok(files.has(file), `${file} shows native Siri once released`);
  }
});

test('the help pages answer the Siri question with the Shortcut until native-siri is released, then with native Siri', () => {
  const answer = (site, route) => site.page(route).querySelector('main').innerHTML;
  const held = buildSite({ env: PROD, repo: { flags: flags(false) } });
  const live = buildSite({ env: PROD, repo: { flags: flags(true) } });
  assert.match(answer(held, '/support'), /Kurzbefehl, den du einmal selbst/);
  assert.match(answer(held, '/en/support'), /Shortcut you set up once yourself/);
  assert.doesNotMatch(answer(live, '/support'), /Kurzbefehl, den du einmal selbst/);
  assert.match(answer(live, '/support'), /ohne eigenen Kurzbefehl/);
  assert.match(answer(live, '/en/support'), /with no shortcut of your own/);
  for (const out of [held, live]) assert.doesNotMatch(answer(out, '/support'), /since-block|draft-banner/);
});

const GATED = `# Seite\n\nImmer.\n\n::: once native-siri\nNachher.\n:::\n\n::: until native-siri\nVorher.\n:::\n\n## Abschnitt {#abschnitt once=native-siri}\n\nNachher-Abschnitt.\n\n## Weiter\n\nEnde.\n`;
const gatedPage = (repo, env) =>
  buildSite({ env, repo, files: { 'legal/gated.md': legal({ locale: 'de', path: '/gated', key: 'gated', body: GATED }) } }).page('/gated').querySelector('main').innerHTML;

test('production renders only the side of a hold gate that is current, without a trace', () => {
  const held = gatedPage({ flags: flags(false) }, PROD);
  assert.match(held, /Vorher/);
  assert.doesNotMatch(held, /Nachher|abschnitt|since-block|draft-banner/);
  assert.match(held, /Ende/);
  const live = gatedPage({ flags: flags(true) }, PROD);
  assert.match(live, /Nachher\./);
  assert.match(live, /Nachher-Abschnitt/);
  assert.doesNotMatch(live, /Vorher|since-block|draft-banner/);
});

test('preview shows both sides of a hold gate, the one not current with a banner', () => {
  const held = gatedPage({ flags: flags(false) }, {});
  assert.match(held, /Vorher/);
  assert.match(held, /<div class="since-block">\n<p class="draft-banner" role="note"><strong>Erst wenn native-siri freigegeben ist, noch nicht live<\/strong><\/p>\n<p>Nachher\./);
  assert.match(held, /id="abschnitt"[^]*Erst wenn native-siri freigegeben ist[^]*Nachher-Abschnitt/);
  const live = gatedPage({ flags: flags(true) }, {});
  assert.match(live, /<div class="since-block">\n<p class="draft-banner" role="note"><strong>Nur bis native-siri freigegeben ist<\/strong><\/p>\n<p>Vorher/);
});

test('a gate on a hold that releases/flags.json does not have fails the build', () => {
  for (const body of ['# T\n\n::: once native-sirri\nX.\n:::\n', '# T\n\n## A {once=nope}\n\nX.\n', '# T\n\n::: until\nX.\n:::\n']) {
    assert.throws(
      () => buildSite({ files: { 'guides/de/g.md': guide({ locale: 'de', slug: 'g', body }) } }),
      /names the hold "[^"]*", but releases\/flags\.json has only/,
    );
  }
});

test('the Claude guides say AI access needs Premium only once integration-lock is released', () => {
  const lock = (released) => {
    const data = JSON.parse(REAL_FLAGS);
    data.holds['integration-lock'].released = released;
    return JSON.stringify(data);
  };
  const guides = [['/de/anleitungen/claude', /braucht Snacklist Premium/], ['/en/guides/claude', /needs Snacklist Premium/]];
  const off = buildSite({ env: PROD, repo: { flags: lock(false) } });
  const on = buildSite({ env: PROD, repo: { flags: lock(true) } });
  for (const [route, premium] of guides) {
    assert.doesNotMatch(off.page(route).querySelector('main').innerHTML, premium);
    assert.match(on.page(route).querySelector('main').innerHTML, premium);
  }
});

test('the privacy policies describe push notifications and Firebase Cloud Messaging only once push-notifications is released', () => {
  const push = (released) => {
    const data = JSON.parse(REAL_FLAGS);
    data.holds['push-notifications'].released = released;
    return JSON.stringify(data);
  };
  const pages = [['/datenschutz', 'mitteilungen'], ['/en/privacy', 'notifications']];
  const off = buildSite({ env: PROD, repo: { flags: push(false) } });
  const on = buildSite({ env: PROD, repo: { flags: push(true) } });
  for (const [route, anchor] of pages) {
    assert.doesNotMatch(off.page(route).querySelector('main').innerHTML, /Firebase Cloud Messaging/);
    assert.equal(off.page(route).querySelector(`#${anchor}`), null);
    const main = on.page(route).querySelector('main').innerHTML;
    assert.equal((main.match(/Firebase Cloud Messaging/g) ?? []).length, 5);
    assert.notEqual(on.page(route).querySelector(`#${anchor}`), null);
  }
});

// Job 472 (Legal review 2026-11-26, M1-M3): the shopping-reminder paragraphs, byte for byte as
// Legal hashed them, replace the 19:00 weekday ones only once shopping-reminders is released; the
// page never shows both. The Art. 21 pointer names the renamed More item in both (LR-7).
const SHOPPING_REMINDERS = {
  '/datenschutz': {
    before: [
      'eine Erinnerung am Abend vor deinen Einkaufstagen',
      'Wenn du unter „Einkaufstag-Erinnerung“ Wochentage auswählst',
      'Wenn du Einkaufstage auswählst, speichern wir die gewählten Wochentage',
      'und deine Einkaufstag-Erinnerung (Wochentage',
      'die Erinnerung außerdem, sobald du keine Einkaufstage mehr auswählst',
    ],
    after: [
      ["In der App für iPhone und Android kannst du Mitteilungen einschalten: wenn jemand etwas auf eine Liste setzt, und Erinnerungen zu deinen Einkaufstagen. Erst wenn du eine dieser Mitteilungen in der App einschaltest, fragt dein Smartphone, ob Snacklist dir Mitteilungen senden darf; beim ersten Start fragt die App nicht. Erlaubst du es, erhält die App über Firebase Cloud Messaging von Google eine Kennung für Mitteilungen (Token), die nur für Snacklist auf diesem Gerät gilt. Wir speichern den Token zu deinem Konto mit der Plattform (iOS oder Android) und den Zeitpunkten, zu denen er angelegt und zuletzt erneuert wurde, für höchstens 10 Geräte je Konto; auf dem Gerät merken wir uns, dass du Mitteilungen eingeschaltet hast. Im Browser gibt es keine Mitteilungen.", '3cd7dcaa32be7bbcb5b20f59acdd3b72ddb500e46dd0e1bc88be1997ed3c5673'],
      ["Wenn du unter „Benachrichtigungen & Erinnerungen“ Erinnerungen anlegst, schicken wir dir zu jeder Erinnerung eine Mitteilung in der Zeitzone deines Geräts, am Tag davor oder am Einkaufstag selbst, zu der Uhrzeit, die du gewählt hast. Der Text nennt die Zahl der offenen Einträge auf deiner Standardliste, nie die Artikelnamen, zum Beispiel „Morgen ist Einkaufstag“ oder „Heute ist Einkaufstag“ und „3 Artikel stehen auf der Liste. Schau kurz rein.“ Solange du noch eine Standardliste wählen musst, schicken wir keine Einkaufserinnerung. Deine Einstellungen bleiben dabei gespeichert. Die Mitteilung verfällt, wenn sie nicht zugestellt werden kann, nach vier Stunden. Die Erinnerung geht an alle deine Geräte, auf denen du Mitteilungen eingeschaltet hast. Deine Erinnerungen gelten nur für dich. Andere Mitglieder deiner Listen sehen sie nicht.", 'a4561cb558dbce3af284c56c93981cebf6aea84fd8bd9f5e7d1e0e75570a5fe6'],
      ["Wenn du Erinnerungen anlegst, speichern wir zu jeder Erinnerung den Einkaufstag, ob sie am Tag davor oder am selben Tag rausgeht, die Uhrzeit, die Zeitzone deines Geräts, die Sprache und das örtliche Datum, an dem diese Erinnerung zuletzt rausgegangen ist (damit sie an einem Tag nur einmal rausgeht), bis du die Erinnerung löschst oder dein Konto löschst.", '5a7c698fd811c8a849b35f0dae6f53d5968af649487461fc605c9134bdf55220'],
      ["und deine Einkaufserinnerungen (jeweils Einkaufstag, Tag davor oder selber Tag, Uhrzeit, Zeitzone, Sprache und das Datum der letzten Erinnerung)", '906c60d94722876ee24926698ee3b52f75029793b3ded71e954765ef323520d8'],
      ["Die Einstellungen zu Mitteilungen und die Einkaufserinnerungen löschen wir mit deinem Konto; eine Erinnerung außerdem, sobald du sie löschst, und alle, sobald keine mehr übrig sind.", 'edc859d56b3523e5934125d4800334d1409e2e002c680fdd1234d52a321085c0'],
    ],
    always: [
      ["in der App unter „Benachrichtigungen & Erinnerungen“ weglassen", '0d063976d6070409f15a0026ef4c5526fe6a62fcc56d7059fa09446a8c628c42'],
    ],
  },
  '/en/privacy': {
    before: [
      'and a reminder the evening before your shopping days',
      'If you pick weekdays under "Shopping-day reminder"',
      'If you pick shopping days, we store the chosen weekdays',
      'and your shopping-day reminder (weekdays',
      'we also delete the reminder as soon as you pick no shopping days',
    ],
    after: [
      ["In the app for iPhone and Android you can turn on notifications: when someone puts something on a list, and reminders for your shopping days. Only when you turn one of these on in the app does your phone ask whether Snacklist may send you notifications; the app does not ask on first launch. If you allow it, the app receives an identifier for notifications (a token) from Google through Firebase Cloud Messaging, valid only for Snacklist on this device. We store the token with your account, along with the platform (iOS or Android) and when it was created and last renewed, for at most 10 devices per account; on the device we remember that you have turned notifications on. There are no notifications in the browser.", 'ced21fd3c78df21d67513b3ab892726e864800cb80aa95116600d5719275834c'],
      ["If you add reminders under \"Notifications & Reminders\", we send you a notification for each reminder in your device's time zone, the day before or on the shopping day itself, at the time you chose. The text gives the number of open items on your default list, never the item names, for example \"Shopping day tomorrow\" or \"Shopping day today\" and \"3 items on the list. Have a quick look.\" While you still need to choose a default list, we don't send shopping reminders. Your settings stay saved. If the notification cannot be delivered, it expires after four hours. The reminder goes to all your devices on which you have turned notifications on. Your reminders are for you only. Other members of your lists cannot see them.", '7d4c090beffd5a72e82421121d644ec610e65c29f81bb1aec4076d9cd6c6eca9'],
      ["If you add reminders, we store for each reminder the shopping day, whether it goes out the day before or on the same day, the time, your device's time zone, the language and the local date on which that reminder last went out (so it goes out only once on that day), until you delete the reminder or delete your account.", '27328e1c0fe7f065b9da814b9c5660d98c4432dc911f817887a97492e0bc411c'],
      ["and your shopping reminders (for each one: the shopping day, the day before or the same day, the time, time zone, language and the date of the last reminder)", '6a5a9f6a78da05c1c1b432dbc4d7c1733a2cacbd7d17c487dd36a77b859df9db'],
      ["We delete your notification settings and the shopping reminders with your account; we also delete a reminder as soon as you delete it, and all of them once none are left.", '9131f4e4aa7ff6c93f6d6b69df1d54b85919efd8ef9ec471fa46eceac5d1c574'],
    ],
    always: [
      ["you can leave it out in the app under \"Notifications & Reminders\"", 'f8620e0bb7f2224fd2203c6e4fb2c9ab9a4172e27c7f96526ed4db8492f0faa3'],
    ],
  },
};

test('job 472: the privacy policies describe shopping reminders, as hashed, only once shopping-reminders is released', () => {
  const reminders = (released) => {
    const data = JSON.parse(REAL_FLAGS);
    data.holds['shopping-reminders'].released = released;
    return JSON.stringify(data);
  };
  assert.equal(JSON.parse(REAL_FLAGS).holds['shopping-reminders'].released, true);
  const held = buildSite({ env: PROD, repo: { flags: reminders(false) } });
  const live = buildSite({ env: PROD, repo: { flags: reminders(true) } });
  for (const [route, { before, after, always }] of Object.entries(SHOPPING_REMINDERS)) {
    const text = (site) => site.page(route).querySelector('main').textContent;
    for (const [wording, sha256] of after) {
      assert.equal(createHash('sha256').update(wording, 'utf8').digest('hex'), sha256, wording);
      assert.ok(!text(held).includes(wording), `${route} shows "${wording}" before the release`);
      assert.equal(text(live).split(wording).length - 1, 1, `${route} shows "${wording}" once after it`);
    }
    for (const [wording, sha256] of always) {
      assert.equal(createHash('sha256').update(wording, 'utf8').digest('hex'), sha256, wording);
      for (const site of [held, live]) assert.equal(text(site).split(wording).length - 1, 1, `${route} shows "${wording}" once`);
    }
    for (const wording of before) {
      assert.equal(text(held).split(wording).length - 1, 1, `${route} shows "${wording}" once before the release`);
      assert.ok(!text(live).includes(wording), `${route} still shows "${wording}" after the release`);
    }
    for (const site of [held, live]) {
      assert.equal((text(site).match(/Firebase Cloud Messaging/g) ?? []).length, 5);
      assert.equal((text(site).match(/(vier Stunden|four hours)/g) ?? []).length, 1);
    }
  }
});

test("the privacy policies' expiry times are the ttl_seconds the senders use (Legal N-424)", () => {
  const repo = new URL('../../', import.meta.url);
  const read = (path) => readFileSync(new URL(path, repo), 'utf8');
  assert.match(read('supabase/functions/push/handler.ts'), /ttl_seconds: z\.int\(\)\.min\(60\)\.max\(86400\)/);
  assert.match(read('supabase/migrations/20261122232004_push_household_add.sql'), /'ttl_seconds', 3600\)/);
  assert.match(read('supabase/migrations/20261123000000_shopping_day_reminder.sql'), /'ttl_seconds', 14400\)/);
  assert.match(read('supabase/migrations/20261127000000_shopping_reminders.sql'), /'ttl_seconds', 14400\)/);
  const de = read('site/content/legal/datenschutz.md');
  const en = read('site/content/legal/privacy.md');
  assert.match(de, /verfällt, wenn sie nicht zugestellt werden kann, nach einer Stunde/);
  assert.match(de, /verfällt, wenn sie nicht zugestellt werden kann, nach vier Stunden/);
  assert.match(en, /it expires after one hour/);
  assert.match(en, /it expires after four hours/);
  assert.doesNotMatch(de, /nach höchstens 24 Stunden/);
  assert.doesNotMatch(en, /after at most 24 hours/);
});

test('the privacy policies name Google LLC, not Google Ireland Limited, as the FCM processor (Legal N-397, N-398)', () => {
  const repo = new URL('../../', import.meta.url);
  for (const file of ['site/content/legal/datenschutz.md', 'site/content/legal/privacy.md']) {
    const text = readFileSync(new URL(file, repo), 'utf8');
    assert.match(text, /Google LLC, 1600 Amphitheatre Parkway/);
    assert.doesNotMatch(text, /Google Ireland Limited/);
  }
});

test('job 397: the privacy text follows unified-keys, the guides follow unified-keys-guides alone', () => {
  const holds = (privacy, guides) => {
    const data = JSON.parse(REAL_FLAGS);
    data.holds['unified-keys'].released = privacy;
    data.holds['unified-keys-guides'].released = guides;
    return JSON.stringify(data);
  };
  const main = (site, route) => site.page(route).querySelector('main').innerHTML;
  const before = buildSite({ env: PROD, repo: { flags: holds(false, false) } });
  const text = buildSite({ env: PROD, repo: { flags: holds(true, false) } });
  const all = buildSite({ env: PROD, repo: { flags: holds(true, true) } });

  assert.match(main(before, '/datenschutz'), /Ein Zugriffstoken gilt nur für den Haushalt/);
  assert.doesNotMatch(main(before, '/datenschutz'), /Ein Zugriffsschlüssel gilt nur/);
  assert.doesNotMatch(main(before, '/en/privacy'), /An access key works/);
  for (const site of [text, all]) {
    assert.match(main(site, '/datenschutz'), /Ein Zugriffsschlüssel gilt nur für die Liste, für die du ihn erstellt hast/);
    // Section 9's analytics event keeps its name „API-Schlüssel genutzt“ (consent text, unchanged).
    assert.doesNotMatch(main(site, '/datenschutz'), /mit einem API-Schlüssel|Rechtsgrundlage für API-Schlüssel|Ein Zugriffstoken gilt/);
    assert.match(main(site, '/en/privacy'), /An access key works only for the list you created it in/);
    assert.doesNotMatch(main(site, '/en/privacy'), /with an API key|Legal basis for API keys|An access token works/);
  }

  // Most apps still show „Zugriffstoken“ until the flag reaches everyone.
  for (const site of [before, text]) {
    assert.match(main(site, '/de/anleitungen/siri-kurzbefehl'), /Token erstellen/);
    assert.doesNotMatch(main(site, '/de/anleitungen/siri-kurzbefehl'), /Schlüssel erstellen/);
    assert.match(main(site, '/de/anleitungen/claude'), /Token erstellen/);
    assert.match(main(site, '/en/guides/claude'), /Create token/);
  }
  assert.match(main(all, '/de/anleitungen/siri-kurzbefehl'), /Schlüssel erstellen/);
  assert.doesNotMatch(main(all, '/de/anleitungen/siri-kurzbefehl'), /Token erstellen/);
  assert.match(main(all, '/de/anleitungen/claude'), /Schlüssel erstellen/);
  assert.match(main(all, '/en/guides/claude'), /Create key/);
});

test('privacy section 7 names list creation, stores and future lists only after mcp-lists-stores', () => {
  assert.equal(JSON.parse(REAL_FLAGS).holds['mcp-lists-stores'].released, true);
  const hold = (released) => {
    const data = JSON.parse(REAL_FLAGS);
    data.holds['mcp-lists-stores'].released = released;
    return JSON.stringify(data);
  };
  const main = (site, route) => site.page(route).querySelector('main').innerHTML;
  const before = buildSite({ env: PROD, repo: { flags: hold(false) } });
  const after = buildSite({ env: PROD, repo: { flags: hold(true) } });

  assert.match(main(before, '/datenschutz'), /Eine erlaubte Verbindung arbeitet in deinem Standardhaushalt/);
  assert.doesNotMatch(main(before, '/datenschutz'), /Ein Zugriffsschlüssel kann keine Listen anlegen/);
  assert.match(main(before, '/datenschutz'), /die Einträge, Listen, Läden und Kategorien dieses einen Haushalts/);
  assert.doesNotMatch(main(before, '/datenschutz'), /Wer den Schlüssel hat, kann damit nur auf die Liste zugreifen/);
  assert.match(main(before, '/en/privacy'), /An approved connection works in your default household/);
  assert.doesNotMatch(main(before, '/en/privacy'), /An access key cannot create lists/);
  assert.match(main(before, '/en/privacy'), /the items, lists, stores and categories of that one household/);
  assert.doesNotMatch(main(before, '/en/privacy'), /Whoever has the key can use it only for the list you created the key for/);

  assert.match(main(after, '/datenschutz'), /Ein Zugriffsschlüssel kann keine Listen anlegen/);
  assert.match(main(after, '/datenschutz'), /alle aktuellen und künftigen Listen/);
  assert.match(main(after, '/datenschutz'), /Auf jeder freigegebenen Liste kann eine Verbindung auch Läden anlegen und umbenennen, Laufwege verwalten/);
  assert.match(main(after, '/datenschutz'), /Eine bestehende Verbindung behält die Berechtigung/);
  assert.match(main(after, '/datenschutz'), /Eine erlaubte Verbindung arbeitet nur auf den Listen, die du auswählst/);
  assert.match(main(after, '/datenschutz'), /Auf einer geteilten Liste erhält der Assistent auch Einträge, die andere Mitglieder eingetragen haben/);
  assert.match(main(after, '/datenschutz'), /Diese Angaben löschen wir, wenn du die Verbindung trennst, sonst mit deinem Konto/);
  assert.match(main(after, '/datenschutz'), /Wer den Schlüssel hat, kann damit nur auf die Liste zugreifen/);
  assert.doesNotMatch(main(after, '/datenschutz'), /sobald das Anlegen von Listen für Haushalte eingeschaltet ist/);
  assert.match(main(after, '/en/privacy'), /An access key cannot create lists/);
  assert.match(main(after, '/en/privacy'), /all current and future lists/);
  assert.match(main(after, '/en/privacy'), /On every list you approve, a connection can also add and rename stores, manage the order you shop in/);
  assert.match(main(after, '/en/privacy'), /An existing connection keeps the permission you already gave/);
  assert.match(main(after, '/en/privacy'), /An approved connection works only on the lists you choose/);
  assert.match(main(after, '/en/privacy'), /On a shared list, the assistant also receives items that other members added/);
  assert.match(main(after, '/en/privacy'), /We delete this data when you disconnect the connection, and otherwise with your account/);
  assert.match(main(after, '/en/privacy'), /Whoever has the key can use it only for the list you created the key for/);
  assert.doesNotMatch(main(after, '/en/privacy'), /once list creation for households is switched on/);
});

test('the help pages answer refund and yearly-plan questions while premium-launch stays unreleased (PS-4)', () => {
  assert.equal(JSON.parse(REAL_FLAGS).holds['premium-launch'].released, false);
  const launch = (released) => {
    const data = JSON.parse(REAL_FLAGS);
    data.holds['premium-launch'].released = released;
    return JSON.stringify(data);
  };
  const pages = [
    [
      '/support',
      'support.html',
      'Kann ich Snacklist Premium zurückgeben?',
      'Was passiert mit Snacklist Premium, wenn ich eine Liste verlasse?',
      ['Wie kündige ich das Jahresabo?', 'Was passiert, wenn mein Premium endet?'],
      /reportaproblem\.apple\.com/,
      /Zu Erstattungen siehe/,
      /Ein Jahresabo rechnen/,
    ],
    [
      '/en/support',
      'en/support.html',
      'Can I get a refund for Snacklist Premium?',
      'What happens to Snacklist Premium if I leave a list?',
      ['How do I cancel the yearly plan?', 'What happens when my Premium ends?'],
      /reportaproblem\.apple\.com/,
      /For refunds, see/,
      /keep billing a yearly subscription/,
    ],
  ];
  const questions = (site, route) => site.page(route).querySelectorAll('main h3').map((h) => h.text.trim());
  const faqLd = (site, route) =>
    site.page(route).querySelectorAll('script[type="application/ld+json"]').map((s) => JSON.parse(s.innerHTML)).find((d) => d['@type'] === 'FAQPage').mainEntity.map((q) => q.name);
  const held = buildSite({ env: PROD, repo: { flags: launch(false) } });
  const live = buildSite({ env: PROD, repo: { flags: launch(true) } });
  for (const [route, file, refund, leave, plan, refundText, pointer, billing] of pages) {
    for (const site of [held, live]) {
      const asked = questions(site, route);
      assert.ok(asked.includes(leave), `${route} keeps the leave-list question`);
      assert.ok(asked.includes(refund), `${route} answers the refund question while premium-launch is ${site === held ? 'held' : 'released'}`);
      for (const heading of plan) assert.ok(asked.includes(heading), `${route} answers "${heading}"`);
      assert.deepEqual(faqLd(site, route), asked);
      const html = site.page(route).querySelector('main').innerHTML;
      assert.match(html, refundText);
      assert.match(html, pointer);
      assert.match(html, billing);
      assert.ok(siteText(site.outDir).some(([f, text]) => f === file && text.includes(refund)));
    }
  }
});

test('the privacy policies state the same new facts in both languages (SW-4, SW-5, PR863-S1, PR866-S1)', () => {
  const repo = new URL('../../', import.meta.url);
  const de = readFileSync(new URL('site/content/legal/datenschutz.md', repo), 'utf8');
  const en = readFileSync(new URL('site/content/legal/privacy.md', repo), 'utf8');
  const pairs = [
    [
      'Auf Anfrage erklären wir dir, wie wir bei einer solchen Verarbeitung unser Interesse und deine Interessen gegeneinander abgewogen haben (Kontakt: Abschnitt 10).',
      'On request we will explain how we weighed our interest against yours for such processing (contact: section 10).',
    ],
    [
      'Zusätzlich zählt die App auf iPhone und Android auf dem Gerät, wie lange und wie oft du sie genutzt hast',
      'In addition, the iPhone and Android app counts on the device how long and how often you have used it',
    ],
    [
      'Das sind reine Zähler ohne Namen, Artikel oder Kennungen; sie verlassen das Gerät nicht.',
      'These are plain counters without names, items or IDs, and they never leave the device.',
    ],
    [
      'speichern wir zu deinem Konto ein Ja oder Nein („Seite wurde gezeigt“)',
      'we store a yes or no ("page was shown") with your account',
    ],
    [
      'Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (unser Interesse, dir unser Angebot nur einmal zu zeigen und nicht bei jeder Anmeldung wieder).',
      'Legal basis: Art. 6(1)(f) GDPR (our interest in showing you our offer only once, not at every sign-in).',
    ],
    [
      'Zu jeder Anfrage von Alexa schreibt unsere Server-Funktion eine Protokollzeile.',
      'For each request from Alexa, our server function writes one log line.',
    ],
    [
      'die ersten 8 Zeichen des Hashs deiner Alexa-Kennung',
      'the first 8 characters of the hash of your Alexa ID',
    ],
    [
      'Diese Protokolle werden nach höchstens 1 Tag gelöscht (Abschnitt 14).',
      'These logs are deleted after at most 1 day (section 14).',
    ],
  ];
  for (const [german, english] of pairs) {
    assert.equal(de.split(german).length - 1, 1, german);
    assert.equal(en.split(english).length - 1, 1, english);
  }
  const map = readFileSync(new URL('docs/PRIVACY_DATA_MAP.md', repo), 'utf8');
  assert.match(map, /Show that page once per account \(P8a\) \| \(f\) \|/);
  assert.match(map, /the first 8 characters of the SHA-256 of Alexa's user id \(`user`\), the same hash `alexa_links` stores/);
  assert.doesNotMatch(map, /stored SHA-256 of Alexa's user id/);
});

// Job 477: a legal page's "Stand:" / "Last updated:" line is written from `updated:`.
const LABELS = { de: 'Stand', en: 'Last updated' };
const longDate = (iso, locale) =>
  new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso));
const datedLegal = (locale, n, updated, line = `${LABELS[locale]}: {{updated}}`) =>
  legal({ locale, path: `/dated-${locale}-${n}`, key: `dated-${locale}-${n}`, updated, body: `# Dated\n\nIntro.\n${line}\n\nText.\n` });
const datedText = (site, locale, n) => site.page(`/dated-${locale}-${n}`).querySelector('main p').text.replace(/\s+/g, ' ');

test('the policy date line is written from updated:, every month in both languages, the day without a zero', () => {
  const files = {};
  for (const locale of ['de', 'en']) {
    for (let month = 1; month <= 12; month++) {
      files[`legal/dated-${locale}-${month}.md`] = datedLegal(locale, month, `2026-${String(month).padStart(2, '0')}-${String(2 * month + 5).padStart(2, '0')}`);
    }
  }
  const site = buildSite({ files });
  assert.equal(datedText(site, 'de', 3), 'Intro. Stand: 11. März 2026');
  assert.equal(datedText(site, 'en', 1), 'Intro. Last updated: 7 January 2026');
  for (const locale of ['de', 'en']) {
    for (let month = 1; month <= 12; month++) {
      const iso = `2026-${String(month).padStart(2, '0')}-${String(2 * month + 5).padStart(2, '0')}`;
      assert.equal(datedText(site, locale, month), `Intro. ${LABELS[locale]}: ${longDate(iso, locale)}`);
    }
  }
});

test("the real policies' date lines are the placeholder and render their updated:", () => {
  const site = buildSite();
  const dir = new URL('../content/legal/', import.meta.url);
  const dated = readdirSync(dir).filter((f) => f.endsWith('.md') && readFileSync(new URL(f, dir), 'utf8').includes('{{updated}}'));
  assert.deepEqual(dated.sort(), ['avv.md', 'datenschutz.md', 'dpa.md', 'nutzungsbedingungen.md', 'privacy.md', 'terms.md']);
  for (const file of dated) {
    const text = readFileSync(new URL(file, dir), 'utf8');
    const field = (name) => text.match(new RegExp(`^${name}: (.*)$`, 'm'))[1];
    const locale = field('locale');
    const main = site.page(field('path')).querySelector('main').text;
    assert.match(main, new RegExp(`^${LABELS[locale]}: ${longDate(field('updated'), locale)}$`, 'm'), file);
    assert.doesNotMatch(main, /\{\{updated\}\}/, file);
  }
});

test('a policy date line fails the build without a valid updated:', () => {
  assert.throws(() => buildSite({ files: { 'legal/dated-de-1.md': datedLegal('de', 1, null) } }), /dated-de-1\.md: missing required frontmatter field "updated"/);
  assert.throws(() => buildSite({ files: { 'legal/dated-de-1.md': datedLegal('de', 1, '2026-02-30') } }), /dated-de-1\.md: frontmatter field "updated" must be a date/);
  const index = readFileSync(new URL('../content/indexes/de.md', import.meta.url), 'utf8').replace(/\n---\n/, '\n---\n\nStand: {{updated}}\n');
  assert.throws(() => buildSite({ files: { 'indexes/de.md': index } }), /indexes\/de\.md: \{\{updated\}\} needs the frontmatter field "updated"/);
});

test('a hand-written policy date line that disagrees with updated: fails the build', () => {
  assert.throws(
    () => buildSite({ files: { 'legal/dated-de-1.md': datedLegal('de', 1, '2026-11-27', 'Stand: 26. November 2026') } }),
    /dated-de-1\.md: "Stand: 26\. November 2026" disagrees with updated: 2026-11-27 \(27\. November 2026\); write "Stand: \{\{updated\}\}"/,
  );
  assert.throws(
    () => buildSite({ files: { 'legal/dated-en-1.md': datedLegal('en', 1, '2026-11-27', 'Last updated: 26 November 2026') } }),
    /dated-en-1\.md: "Last updated: 26 November 2026" disagrees with updated: 2026-11-27/,
  );
  const agreeing = buildSite({ files: { 'legal/dated-en-1.md': datedLegal('en', 1, '2026-11-27', 'Last updated: 27 November 2026') } });
  assert.equal(datedText(agreeing, 'en', 1), 'Intro. Last updated: 27 November 2026');
});

test('updated: may be quoted, spaced or commented, and the date line may end in a hard break', () => {
  const forms = ["'2026-11-27'", '"2026-11-27"', ' 2026-11-27', '2026-11-27 # Legal N-279'];
  const files = Object.fromEntries(forms.map((updated, n) => [`legal/dated-de-${n}.md`, datedLegal('de', n, updated, 'Stand: {{updated}}  ')]));
  const site = buildSite({ files });
  forms.forEach((_, n) => assert.equal(datedText(site, 'de', n), 'Intro. Stand: 27. November 2026'));
});
