import type { AccessKey, AppConn, Fixture } from './data';
import { SCENARIOS } from './data';
import type { OptionId } from './options';

export type Sheet =
  | null
  | 'setup'
  | 'manual'
  | { kind: 'confirmDisc'; id: string }
  | { kind: 'confirmRevoke'; id: string }
  | { kind: 'newKey'; kindKey: 'pat' | 'api' };

export interface State {
  apps: AppConn[];
  keys: AccessKey[];
  premium: boolean;
  /** First Advanced disclosure (Today, AK1, AK2, AK4, AK5). */
  advanced: boolean;
  /** AK3: MCP address layer. */
  addressOpen: boolean;
  /** AK3: keys layer. */
  keysOpen: boolean;
  sheet: Sheet;
  notice: string | null;
  copied: boolean;
}

export type Action =
  | { type: 'reset'; fixture: Fixture; option: OptionId }
  | { type: 'toggleAdvanced' }
  | { type: 'toggleAddress' }
  | { type: 'toggleKeys' }
  | { type: 'openSetup' }
  | { type: 'openManual' }
  | { type: 'closeSheet' }
  | { type: 'connect'; name: AppConn }
  | { type: 'askDisc'; id: string }
  | { type: 'disc'; id: string }
  | { type: 'askRevoke'; id: string }
  | { type: 'revoke'; id: string }
  | { type: 'create'; kind: 'pat' | 'api'; notice: string }
  | { type: 'copied' }
  | { type: 'clearNotice' };

/** Keys force Advanced open on Today/AK1–AK3 (production Market rule). */
function keysForceOpen(option: OptionId, keys: AccessKey[]): boolean {
  if (keys.length === 0) return false;
  return option === 'today' || option === 'ak1' || option === 'ak2' || option === 'ak3';
}

export function initialState(fixture: Fixture, option: OptionId): State {
  const s = SCENARIOS[fixture];
  const open = keysForceOpen(option, s.keys);
  return {
    apps: s.apps.map((a) => ({ ...a })),
    keys: s.keys.map((k) => ({ ...k })),
    premium: s.premium,
    advanced: open,
    addressOpen: open,
    keysOpen: open && option === 'ak3',
    sheet: null,
    notice: null,
    copied: false,
  };
}

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'reset':
      return initialState(action.fixture, action.option);
    case 'toggleAdvanced':
      return { ...state, advanced: !state.advanced, copied: false };
    case 'toggleAddress':
      return { ...state, addressOpen: !state.addressOpen };
    case 'toggleKeys':
      return { ...state, keysOpen: !state.keysOpen };
    case 'openSetup':
      return { ...state, sheet: 'setup' };
    case 'openManual':
      return { ...state, sheet: 'manual' };
    case 'closeSheet':
      return { ...state, sheet: null };
    case 'connect':
      if (state.apps.some((a) => a.id === action.name.id)) {
        return { ...state, sheet: null };
      }
      return {
        ...state,
        apps: [...state.apps, action.name],
        sheet: null,
        notice: 'connected',
      };
    case 'askDisc':
      return { ...state, sheet: { kind: 'confirmDisc', id: action.id } };
    case 'disc':
      return {
        ...state,
        apps: state.apps.filter((a) => a.id !== action.id),
        sheet: null,
        notice: 'disc',
      };
    case 'askRevoke':
      return { ...state, sheet: { kind: 'confirmRevoke', id: action.id } };
    case 'revoke':
      return {
        ...state,
        keys: state.keys.filter((k) => k.id !== action.id),
        sheet: null,
        notice: 'revoked',
      };
    case 'create': {
      if (!state.premium) return state;
      const id = `${action.kind}-${state.keys.length + 1}`;
      const key: AccessKey = {
        id,
        kind: action.kind,
        name:
          action.kind === 'pat'
            ? { en: 'New access key', de: 'Neuer Zugriffsschlüssel' }
            : { en: 'New API key', de: 'Neuer API-Schlüssel' },
        hint: '9e2c',
        scopes: action.kind === 'api' ? { en: 'Read only', de: 'Nur lesen' } : undefined,
      };
      return {
        ...state,
        keys: [...state.keys, key],
        sheet: { kind: 'newKey', kindKey: action.kind },
        notice: 'key',
        advanced: true,
        keysOpen: true,
      };
    }
    case 'copied':
      return { ...state, copied: true };
    case 'clearNotice':
      return { ...state, notice: null, copied: false };
    default:
      return state;
  }
}

/** K2: create buttons only when Premium is active. */
export function canCreate(state: State): boolean {
  return state.premium;
}

export function showPremiumCard(state: State): boolean {
  return !state.premium;
}
