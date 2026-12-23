import type { L10n } from './data';

export const OPTION_ORDER = ['today', 'ak1', 'ak2', 'ak3', 'ak4', 'ak5'] as const;
export type OptionId = (typeof OPTION_ORDER)[number];

export interface OptionSpec {
  code: string;
  slug: string;
  name: L10n;
  line: L10n;
}

/** Every option is Market only. No old-design variant and no design-switch flag. */
export const OPTIONS: Record<OptionId, OptionSpec> = {
  today: {
    code: 'Today',
    slug: 'today',
    name: {
      en: 'Market access page (PR #885)',
      de: 'Market-Zugangsseite (PR #885)',
    },
    line: {
      en: 'Connected apps first, then a Connect CTA (or “Connect another”). Siri below. Advanced expands for the MCP address, access keys and API keys. Create buttons sit in Advanced. Existing keys force Advanced open.',
      de: 'Zuerst verbundene Apps, dann „KI verbinden“ (oder „Weitere verbinden“). Darunter Siri. „Erweitert“ öffnet MCP-Adresse, Zugriffsschlüssel und API. Anlegen sitzt in Erweitert. Vorhandene Schlüssel öffnen Erweitert von selbst.',
    },
  },
  ak1: {
    code: 'AK1',
    slug: 'ak1-oauth-guide',
    name: {
      en: 'Short OAuth guide first',
      de: 'Kurze OAuth-Anleitung zuerst',
    },
    line: {
      en: 'A three-step OAuth guide opens the page (“Open → Sign in → Review”). A line says you do not need a key. Connected apps follow. Advanced holds the MCP address and keys only.',
      de: 'Eine dreistufige OAuth-Anleitung steht oben („Öffnen → Anmelden → Prüfen“). Ein Satz sagt: kein Schlüssel nötig. Danach die verbundenen Apps. Erweitert hält nur MCP-Adresse und Schlüssel.',
    },
  },
  ak2: {
    code: 'AK2',
    slug: 'ak2-connector-cards',
    name: {
      en: 'Named connector cards',
      de: 'Karten je Assistent',
    },
    line: {
      en: 'ChatGPT, Claude, Other MCP, Siri and Alexa each get a card with Connect (OAuth or listing). No key on that path. Connected cards show Manage. Advanced keeps keys and the raw MCP URL.',
      de: 'ChatGPT, Claude, anderer MCP, Siri und Alexa je eine Karte mit Verbinden (OAuth oder Listing). Kein Schlüssel auf dem Weg. Verbundene Karten zeigen Verwalten. Erweitert hält Schlüssel und die MCP-URL.',
    },
  },
  ak3: {
    code: 'AK3',
    slug: 'ak3-two-layer-advanced',
    name: {
      en: 'Two-layer Advanced',
      de: 'Erweitert in zwei Lagen',
    },
    line: {
      en: 'Like Today for connectors, but Advanced has two taps: first the MCP server address, then “Keys & API” for create/revoke. Create stays Premium-only (K2).',
      de: 'Wie Today für Verbinder, aber Erweitert braucht zwei Tipps: zuerst die MCP-Adresse, dann „Schlüssel & API“ zum Anlegen/Widerrufen. Anlegen nur mit Premium (K2).',
    },
  },
  ak4: {
    code: 'AK4',
    slug: 'ak4-jobs-not-tools',
    name: {
      en: 'Jobs, not tools',
      de: 'Aufgaben statt Werkzeuge',
    },
    line: {
      en: 'Rows ask what you want: Connect ChatGPT, Connect Claude, Set up Siri, Use with code. The last opens Advanced. Connected apps sit under “Already connected”. Keys never appear on the primary surface.',
      de: 'Zeilen fragen, was du willst: ChatGPT verbinden, Claude verbinden, Siri einrichten, Mit Code nutzen. Letzteres öffnet Erweitert. Verbundene Apps unter „Schon verbunden“. Schlüssel nie auf der Hauptfläche.',
    },
  },
  ak5: {
    code: 'AK5',
    slug: 'ak5-status-only',
    name: {
      en: 'Status page + Advanced link',
      de: 'Statusseite + Link Erweitert',
    },
    line: {
      en: 'Only connection status and one primary Connect button. A quiet text link at the bottom opens Advanced (MCP URL and keys). Strongest progressive disclosure.',
      de: 'Nur Verbindungsstatus und ein großer Verbinden-Knopf. Ein ruhiger Textlink unten öffnet Erweitert (MCP-URL und Schlüssel). Stärkste progressive Enthüllung.',
    },
  },
};
