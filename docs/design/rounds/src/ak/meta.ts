import type { L10n } from './data';

/**
 * Rows come from `node scripts/verify-ak.mjs --print` at 390×844.
 * The verify fails when the page table differs from what it measures.
 */
export const MEASURED = {
  method:
    'Measured by scripts/verify-ak.mjs in the built sandbox at 390×844, German, light, 100 % text unless a column says otherwise. Market (Pickle) only — no old-design variant. “Primary controls” counts visible interactive targets above Advanced (and above the Advanced link on AK5). Create visibility is after opening Advanced (and the Keys layer on AK3). K2: create must stay hidden when Premium is off.',
  columns: [
    'Option',
    'Taps to start OAuth (empty · Premium)',
    '“No key needed” on primary path',
    'MCP URL before Advanced',
    'Create before Advanced',
    'Primary controls (empty · Premium)',
    'Advanced layers',
    'Create without Premium (K2)',
    'Existing key visible without Premium',
    'Large text 200 %: title + primary CTA readable without scrolling (DE+EN)',
  ],
  rows: [
    [
      'Today',
      '1',
      'no',
      'no',
      'no',
      '3',
      '1',
      'no',
      'yes',
      'yes',
    ],
    [
      'AK1',
      '1',
      'yes',
      'no',
      'no',
      '3',
      '1',
      'no',
      'yes',
      'partial (Start setup needs a short scroll)',
    ],
    [
      'AK2',
      '1',
      'yes',
      'no',
      'no',
      '5',
      '1',
      'no',
      'yes',
      'partial (Connect cards need scroll)',
    ],
    [
      'AK3',
      '1',
      'no',
      'no',
      'no',
      '3',
      '2',
      'no',
      'yes',
      'yes',
    ],
    [
      'AK4',
      '1',
      'no',
      'no',
      'no',
      '5',
      '1 (via job)',
      'no',
      'yes',
      'yes',
    ],
    [
      'AK5',
      '1',
      'in setup sheet',
      'no',
      'no',
      '3',
      '1 (link)',
      'no',
      'yes',
      'yes',
    ],
  ],
  notes: [
    'Every option is Market only (Pickle tokens). Peter, 23 Dec 2026: Market replaces the old design completely — no design-switch flag.',
    'K2 still applies on every option: Create access key / Create API key hide without Premium; existing keys stay visible and revocable.',
    'Connecting an AI over MCP never requires creating a key on the primary path in any option.',
    'At 200 % German, AK1’s three OAuth steps push “Start setup” just below the fold; the title and “no key” line stay readable. AK2’s five connector cards need scrolling before Advanced.',
  ],
};

export const RECOMMENDATION: Record<'en' | 'de', string[]> = {
  en: [
    'Recommend AK1 (short OAuth guide first). It matches Peter’s 23 Dec direction: the page leads with how to connect through the normal OAuth flow, says you do not need a key, then shows connectors; keys stay under Advanced as a fallback.',
    'Runner-up: AK5 (status page + Advanced link). Fewest primary controls and the strongest disclosure, but the OAuth steps only appear after tapping Connect, so the page itself teaches less.',
    'Skip AK2 for the first ship: named cards make connectors vivid, yet at large text they need scrolling before Advanced, and brand cards add legal surface. AK3’s second layer helps power users but costs an extra tap for the MCP URL. AK4’s job list hides Siri’s natural place and buries Advanced behind “Use with code”.',
  ],
  de: [
    'Empfehlung: AK1 (kurze OAuth-Anleitung zuerst). Passt zu Peters Richtung vom 23.12.: die Seite führt mit dem normalen OAuth-Weg, sagt dass kein Schlüssel nötig ist, zeigt dann Verbinder; Schlüssel bleiben unter Erweitert als Ausweichweg.',
    'Zweiter Platz: AK5 (Statusseite + Link Erweitert). Wenigste Hauptsteuerungen und stärkste Enthüllung, aber die OAuth-Schritte erscheinen erst nach Tippen auf Verbinden — die Seite selbst erklärt weniger.',
    'AK2 nicht zuerst: Karten machen Verbinder klar, brauchen bei großer Schrift aber Scrollen vor Erweitert und mehr Markenfläche. AK3 hilft Power-Usern, kostet aber einen Tipp extra für die MCP-URL. AK4 versteckt Siri und vergräbt Erweitert hinter „Mit Code nutzen“.',
  ],
};

export const QUESTIONS: {
  id: string;
  en: string;
  de: string;
  default: L10n;
}[] = [
  {
    id: 'AK-Q1',
    en: 'Which option should the app build?',
    de: 'Welche Option soll die App bauen?',
    default: { en: 'AK1', de: 'AK1' },
  },
  {
    id: 'AK-Q2',
    en: 'Should the OAuth guide stay on the access page, or only inside the Connect sheet (as Today / AK5)?',
    de: 'Soll die OAuth-Anleitung auf der Zugangsseite bleiben oder nur im Verbinden-Blatt (wie Today / AK5)?',
    default: {
      en: 'On the page (AK1), three short steps',
      de: 'Auf der Seite (AK1), drei kurze Schritte',
    },
  },
  {
    id: 'AK-Q3',
    en: 'Where does the MCP server URL live?',
    de: 'Wo liegt die MCP-Server-URL?',
    default: {
      en: 'Only under Advanced (and in the “other assistant” sheet)',
      de: 'Nur unter Erweitert (und im Blatt „anderer Assistent“)',
    },
  },
  {
    id: 'AK-Q4',
    en: 'One Advanced disclosure, or two layers (address then keys) as in AK3?',
    de: 'Eine Erweitert-Stufe oder zwei Lagen (Adresse, dann Schlüssel) wie AK3?',
    default: {
      en: 'One layer; address and keys together',
      de: 'Eine Lage; Adresse und Schlüssel zusammen',
    },
  },
  {
    id: 'AK-Q5',
    en: 'Named connector cards (ChatGPT / Claude / …) on the page, or one Connect CTA?',
    de: 'Karten je Assistent auf der Seite oder ein Verbinden-Knopf?',
    default: {
      en: 'One Connect CTA; listings stay in the setup sheet',
      de: 'Ein Verbinden-Knopf; Listings bleiben im Einrichtungsblatt',
    },
  },
  {
    id: 'AK-Q6',
    en: 'When Premium expires, keep existing keys visible and revocable (K2) and hide Create — confirm?',
    de: 'Wenn Premium endet: vorhandene Schlüssel sichtbar und widerrufbar (K2), Anlegen verstecken — bestätigen?',
    default: { en: 'yes, K2 as stated', de: 'ja, K2 wie beschrieben' },
  },
  {
    id: 'AK-Q7',
    en: 'Does “You don’t need a key” stay as a green line on the page (AK1), or only inside setup?',
    de: 'Bleibt „Du brauchst keinen Schlüssel“ als grüne Zeile auf der Seite (AK1) oder nur in der Einrichtung?',
    default: {
      en: 'On the page above the steps',
      de: 'Auf der Seite über den Schritten',
    },
  },
  {
    id: 'AK-Q8',
    en: 'Ship behind a flag, or straight to everyone on Market?',
    de: 'Hinter einer Flag, oder direkt für alle auf Market?',
    default: {
      en: 'Straight on Market (no design-switch flag)',
      de: 'Direkt auf Market (keine Design-Umschalt-Flag)',
    },
  },
  {
    id: 'AK-Q9',
    en: 'Siri: keep its own section under connectors (Today / AK1), or fold into connector cards (AK2)?',
    de: 'Siri: eigener Abschnitt unter den Verbindern (Today / AK1) oder in die Karten (AK2)?',
    default: {
      en: 'Own section under connectors',
      de: 'Eigener Abschnitt unter den Verbindern',
    },
  },
  {
    id: 'AK-Q10',
    en: 'If keys already exist, force Advanced open (Today) or keep it collapsed with a badge count?',
    de: 'Wenn schon Schlüssel da sind: Erweitert automatisch öffnen (Today) oder zu, mit Zähler?',
    default: {
      en: 'Force open when any non-Siri key exists (Today)',
      de: 'Automatisch öffnen, sobald ein Nicht-Siri-Schlüssel existiert (Today)',
    },
  },
];
