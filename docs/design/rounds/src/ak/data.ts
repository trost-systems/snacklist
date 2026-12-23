export type Lang = 'en' | 'de';
export type L10n = Record<Lang, string>;

export const FIXTURES = ['empty', 'connected', 'keys', 'freeKeys', 'freeEmpty'] as const;
export type Fixture = (typeof FIXTURES)[number];

export interface AppConn {
  id: string;
  name: L10n;
  detail: L10n;
  /** Alexa stays free (N-27). */
  alexa?: boolean;
}

export interface AccessKey {
  id: string;
  kind: 'pat' | 'api';
  name: L10n;
  hint: string;
  scopes?: L10n;
}

export interface FixtureSpec {
  label: string;
  premium: boolean;
  apps: AppConn[];
  keys: AccessKey[];
}

const chatgpt: AppConn = {
  id: 'chatgpt',
  name: { en: 'ChatGPT', de: 'ChatGPT' },
  detail: {
    en: 'Groceries · Friday pizza',
    de: 'Einkauf · Freitagspizza',
  },
};

const alexa: AppConn = {
  id: 'alexa',
  name: { en: 'Amazon Alexa', de: 'Amazon Alexa' },
  detail: { en: 'All current and future lists', de: 'Alle jetzigen und künftigen Listen' },
  alexa: true,
};

const laptop: AccessKey = {
  id: 'pat-1',
  kind: 'pat',
  name: { en: 'My laptop', de: 'Mein Laptop' },
  hint: '8f3a',
};

const script: AccessKey = {
  id: 'api-1',
  kind: 'api',
  name: { en: 'Home Assistant', de: 'Home Assistant' },
  hint: 'c2b1',
  scopes: { en: 'Read only', de: 'Nur lesen' },
};

export const SCENARIOS: Record<Fixture, FixtureSpec> = {
  empty: {
    label: 'Empty · Premium',
    premium: true,
    apps: [],
    keys: [],
  },
  connected: {
    label: 'Connected · Premium',
    premium: true,
    apps: [chatgpt, alexa],
    keys: [],
  },
  keys: {
    label: 'Keys present · Premium',
    premium: true,
    apps: [chatgpt],
    keys: [laptop, script],
  },
  freeKeys: {
    label: 'Free · existing key',
    premium: false,
    apps: [chatgpt],
    keys: [laptop],
  },
  freeEmpty: {
    label: 'Free · empty',
    premium: false,
    apps: [],
    keys: [],
  },
};

export const MCP_URL = 'https://mcp.snacklist.app';
export const API_URL = 'https://api.snacklist.app/v1';
export const HOUSEHOLD = { en: 'Brandt family', de: 'Familie Brandt' };

export const COPY = {
  de: {
    title: 'Integrationen & Zugänge',
    back: 'Zurück',
    more: 'Mehr',
    list: 'Liste',
    connected: 'Verbundene Apps',
    noConnected: 'Noch keine Apps verbunden.',
    setup: 'KI verbinden',
    another: 'Weitere verbinden',
    refresh: 'Aktualisieren',
    advanced: 'Erweitert · Schlüssel und API',
    advancedHint: 'Serveradresse und Zugangsschlüssel',
    advancedLink: 'Erweiterte Optionen',
    mcp: 'MCP-Server',
    mcpBody: 'Für KI-Assistenten',
    api: 'API',
    apiBody: 'Für eigene Skripte und Automatisierungen',
    apiDocs: 'API-Dokumentation',
    createPat: 'Zugriffsschlüssel erstellen',
    createApi: 'API-Schlüssel erstellen',
    noPat: 'Kein aktiver Zugriffsschlüssel.',
    noApi: 'Kein API-Schlüssel.',
    household: (h: string) => `Schlüssel für „${h}“`,
    hint: (h: string) => `…${h}`,
    created: 'Erstellt am 11.9.2026',
    never: 'Nie benutzt',
    revoke: 'Widerrufen',
    disconnect: 'Trennen',
    siri: 'Siri',
    siriHint: 'Zum Beispiel: „Hey Siri, Snacklist hinzufügen“.',
    siriPhrases: 'Beispielsätze',
    premiumTitle: 'Teil von Snacklist Premium',
    premiumBody:
      'KI-Assistenten gehören zu Snacklist Premium. Deine Verbindungen bleiben gespeichert und funktionieren wieder, sobald du Snacklist Premium hast.',
    premiumBuy: 'Snacklist Premium freischalten',
    guideTitle: 'KI-Assistenten verbinden',
    guideNoKey: 'Du brauchst keinen Schlüssel.',
    step1t: 'Assistent öffnen',
    step1b: 'Snacklist in der KI-App öffnen oder den MCP-Server hinzufügen.',
    step2t: 'Bei Snacklist anmelden',
    step2b: 'Mit diesem Konto anmelden und verbinden.',
    step3t: 'Zugriff prüfen',
    step3b: 'Listen und Rechte prüfen, bevor du zustimmst.',
    startSetup: 'Einrichtung starten',
    copyUrl: 'Adresse kopieren',
    copied: 'Kopiert.',
    keysLayer: 'Schlüssel & API',
    keysLayerHint: 'Anlegen und widerrufen',
    addressLayer: 'Serveradresse',
    addressLayerHint: 'MCP-URL zum Eintragen',
    jobsTitle: 'Was möchtest du tun?',
    jobChatgpt: 'ChatGPT verbinden',
    jobClaude: 'Claude verbinden',
    jobSiri: 'Siri einrichten',
    jobCode: 'Mit Code / API nutzen',
    already: 'Schon verbunden',
    connectors: 'Assistenten',
    connect: 'Verbinden',
    manage: 'Verwalten',
    otherMcp: 'Anderer MCP-Client',
    otherMcpBody: 'Cursor, Claude Desktop und ähnliche',
    claude: 'Claude',
    chatgpt: 'ChatGPT',
    alexa: 'Amazon Alexa',
    paused: 'Pausiert ohne Premium',
    noticeConnected: 'Verbunden. Die App erscheint unter Verbundene Apps.',
    noticeKey: 'Schlüssel erstellt (nur einmal gezeigt).',
    noticeRevoked: 'Schlüssel widerrufen.',
    noticeDisc: 'Getrennt.',
    k2Note: 'Anlegen nur mit Premium. Vorhandene Schlüssel bleiben sichtbar.',
    close: 'Schließen',
    done: 'Fertig',
    confirmDisc: 'Trennen?',
    confirmRevoke: 'Widerrufen?',
    cancel: 'Abbrechen',
  },
  en: {
    title: 'Integrations & Access',
    back: 'Back',
    more: 'More',
    list: 'List',
    connected: 'Connected apps',
    noConnected: 'No apps connected yet.',
    setup: 'Connect your assistant',
    another: 'Connect another assistant',
    refresh: 'Refresh connected apps',
    advanced: 'Advanced · Keys and API',
    advancedHint: 'Server address and access keys',
    advancedLink: 'Advanced options',
    mcp: 'MCP server',
    mcpBody: 'For AI assistants',
    api: 'API',
    apiBody: 'For your own scripts and automations',
    apiDocs: 'API documentation',
    createPat: 'Create access key',
    createApi: 'Create API key',
    noPat: 'No active access key.',
    noApi: 'No API key.',
    household: (h: string) => `Keys for “${h}”`,
    hint: (h: string) => `…${h}`,
    created: 'Created 11 Sep 2026',
    never: 'Never used',
    revoke: 'Revoke',
    disconnect: 'Disconnect',
    siri: 'Siri',
    siriHint: 'For example, say “Hey Siri, Snacklist add”.',
    siriPhrases: 'Example phrases',
    premiumTitle: 'Part of Snacklist Premium',
    premiumBody:
      'AI assistants are part of Snacklist Premium. Your connections stay saved and work again as soon as you have Snacklist Premium.',
    premiumBuy: 'Unlock Snacklist Premium',
    guideTitle: 'Connect an AI assistant',
    guideNoKey: 'You don’t need a key.',
    step1t: 'Open your assistant',
    step1b: 'Open Snacklist in the AI app or add this MCP server.',
    step2t: 'Sign in to Snacklist',
    step2b: 'Sign in with this account and connect.',
    step3t: 'Review access',
    step3b: 'Check lists and permissions before you agree.',
    startSetup: 'Start setup',
    copyUrl: 'Copy address',
    copied: 'Copied.',
    keysLayer: 'Keys & API',
    keysLayerHint: 'Create and revoke',
    addressLayer: 'Server address',
    addressLayerHint: 'MCP URL to paste',
    jobsTitle: 'What do you want to do?',
    jobChatgpt: 'Connect ChatGPT',
    jobClaude: 'Connect Claude',
    jobSiri: 'Set up Siri',
    jobCode: 'Use with code / API',
    already: 'Already connected',
    connectors: 'Assistants',
    connect: 'Connect',
    manage: 'Manage',
    otherMcp: 'Other MCP client',
    otherMcpBody: 'Cursor, Claude Desktop and similar',
    claude: 'Claude',
    chatgpt: 'ChatGPT',
    alexa: 'Amazon Alexa',
    paused: 'Paused without Premium',
    noticeConnected: 'Connected. The app appears under Connected apps.',
    noticeKey: 'Key created (shown once).',
    noticeRevoked: 'Key revoked.',
    noticeDisc: 'Disconnected.',
    k2Note: 'Create only with Premium. Existing keys stay visible.',
    close: 'Close',
    done: 'Done',
    confirmDisc: 'Disconnect?',
    confirmRevoke: 'Revoke?',
    cancel: 'Cancel',
  },
} as const;

export type Copy = (typeof COPY)[Lang];
