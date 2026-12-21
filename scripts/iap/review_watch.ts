// Read-only after both store submissions. This job never opens a Play edit,
// requests a release, follows a redirect, or passes provider data to a log.
import { appAppleId, ascTokens } from './apple_product.ts';
import { packageName, playAccessToken, type ServiceAccount } from './google_product.ts';

export interface Target {
  version: string;
  build: number;
  notes: { de: string; en: string };
  awaitingPlay?: boolean;
  awaitingApple?: boolean;
}
type Apple = 'review' | 'ready' | 'blocked' | 'processing' | 'reported';
type Play = 'review' | 'managed' | 'absent' | 'blocked' | 'reported';
interface Snapshot {
  apple: Apple;
  play: Play;
}
interface Resource {
  type?: string;
  id?: string;
  attributes?: Record<string, unknown>;
}
interface TrackRelease {
  track?: string;
  releaseLifecycleState?: string;
  activeArtifacts?: { versionCode?: number }[];
}
type Get = <T>(path: string) => Promise<T>;

async function appleVersion(version: string, get: Get) {
  const versions = await get<{ data?: Resource[]; links?: { next?: string } }>(
    '/v1/apps/' + appAppleId + '/appStoreVersions?filter[platform]=IOS&filter[versionString]=' +
      version + '&limit=2',
  );
  const current = versions.data?.[0];
  const attrs = current?.attributes;
  if (
    versions.links?.next || versions.data?.length !== 1 || current?.type !== 'appStoreVersions' ||
    !current.id || !/^[a-zA-Z0-9-]+$/.test(current.id) || attrs?.versionString !== version ||
    attrs.platform !== 'IOS'
  ) return null;
  const base = '/v1/appStoreVersions/' + current.id;
  const [selected, texts] = await Promise.all([
    get<{ data?: Resource }>(base + '/build'),
    get<{ data?: Resource[]; links?: { next?: string } }>(
      base + '/appStoreVersionLocalizations?limit=3',
    ),
  ]);
  return { attrs, build: selected.data, texts };
}

async function appleReview(target: Target, get: Get): Promise<Apple> {
  const result = await appleVersion(target.version, get);
  if (!result || result.attrs.releaseType !== 'MANUAL') return 'blocked';
  const { attrs, build, texts } = result;
  if (
    build?.type !== 'builds' || !build.id || build.attributes?.version !== String(target.build) ||
    build.attributes.processingState !== 'VALID' || build.attributes.expired !== false
  ) return 'blocked';
  const matches = (locale: string, value: string): boolean =>
    texts.data?.some((r) =>
      r.type === 'appStoreVersionLocalizations' &&
      r.attributes?.locale === locale && r.attributes.whatsNew === value.trim()
    ) === true;
  if (
    texts.links?.next || texts.data?.length !== 2 ||
    !matches('de-DE', target.notes.de) || !matches('en-US', target.notes.en)
  ) return 'blocked';
  const state = attrs.appVersionState ?? attrs.appStoreState;
  if (state === 'PENDING_DEVELOPER_RELEASE') return 'ready';
  if (target.awaitingApple === true && target.awaitingPlay === true) {
    if (state === 'READY_FOR_DISTRIBUTION' || state === 'READY_FOR_SALE') return 'reported';
    if (
      state === 'PENDING_APPLE_RELEASE' || state === 'PROCESSING_FOR_DISTRIBUTION' ||
      state === 'PROCESSING_FOR_APP_STORE'
    ) return 'processing';
    return 'blocked';
  }
  if (state === 'WAITING_FOR_REVIEW' || state === 'IN_REVIEW' || state === 'ACCEPTED') {
    return 'review';
  }
  return 'blocked';
}

function playSummaries(get: Get) {
  return get<{ releases?: TrackRelease[]; nextPageToken?: string }>(
    '/androidpublisher/v3/applications/' + packageName + '/tracks/production/releases',
  );
}

async function playReview(target: Target, get: Get): Promise<Play> {
  const result = await playSummaries(get);
  // PUBLISHED can include halted or partial rollouts. It can never count
  // as proof that the exact update is still held by Managed publishing.
  if (
    !Array.isArray(result.releases) || !result.releases.length ||
    result.releases.length >= 20 || result.nextPageToken
  ) return 'blocked';
  let verdict: Play = 'absent';
  for (const release of result.releases) {
    const codes = release.activeArtifacts?.map((a) => a.versionCode);
    if (
      release.track !== 'production' || !codes?.length ||
      codes.some((n) => !Number.isSafeInteger(n) || !n || n <= 0)
    ) return 'blocked';
    if (
      release.releaseLifecycleState === 'RELEASE_LIFECYCLE_STATE_PUBLISHED' &&
      codes.every((n) => n !== undefined && n < target.build)
    ) continue;
    if (codes.length !== 1 || codes[0] !== target.build || verdict !== 'absent') return 'blocked';
    switch (release.releaseLifecycleState) {
      case 'RELEASE_LIFECYCLE_STATE_IN_REVIEW':
        verdict = 'review';
        break;
      case 'RELEASE_LIFECYCLE_STATE_APPROVED_NOT_PUBLISHED':
        verdict = 'managed';
        break;
      case 'RELEASE_LIFECYCLE_STATE_PUBLISHED':
        // This is a reason for a full publisher check after owner approval.
        // The summary alone cannot prove a complete, unhalted rollout.
        if (target.awaitingPlay !== true) return 'blocked';
        verdict = 'reported';
        break;
      default:
        return 'blocked';
    }
  }
  return verdict;
}

const hosts = {
  Apple: 'https://api.appstoreconnect.apple.com',
  Play: 'https://androidpublisher.googleapis.com',
};
type Reader = keyof typeof hosts;
type Problem =
  | 'access'
  | 'bad request'
  | 'not found'
  | 'rate limit'
  | 'provider'
  | 'request'
  | 'transport'
  | 'invalid JSON';

// Only these fixed labels may reach the diagnostic log. Never include a
// provider response, URL, token or exception, even on a failed request.
class ReadFailure extends Error {
  constructor(store: Reader, problem: Problem) {
    super('Review status unavailable (' + store + ', ' + problem + ')');
  }
}

function unverified(error: unknown): false {
  if (import.meta.main) {
    console.error(error instanceof ReadFailure ? error.message : 'Review check unavailable');
  }
  return false;
}

function reader(store: Reader, token: string, request: typeof fetch): Get {
  if (!token) throw new ReadFailure(store, 'access');
  return async <T>(path: string): Promise<T> => {
    let response: Response;
    try {
      response = await request(hosts[store] + path, {
        method: 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: { authorization: 'Bearer ' + token },
      });
    } catch {
      throw new ReadFailure(store, 'transport');
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      const { status } = response;
      if (status === 400) throw new ReadFailure(store, 'bad request');
      if (status === 401 || status === 403) throw new ReadFailure(store, 'access');
      if (status === 404) throw new ReadFailure(store, 'not found');
      if (status === 429) throw new ReadFailure(store, 'rate limit');
      throw new ReadFailure(store, status >= 500 ? 'provider' : 'request');
    }
    try {
      return await response.json() as T;
    } catch {
      throw new ReadFailure(store, 'invalid JSON');
    }
  };
}

export async function inspect(
  target: Target,
  apple: string,
  play: string,
  request = fetch,
): Promise<Snapshot> {
  if (
    !/^\d+\.\d+\.\d+$/.test(target.version) || !Number.isSafeInteger(target.build) ||
    target.build < 1 || target.build > 2100000000 || !target.notes?.en?.trim() ||
    !target.notes?.de?.trim()
  ) {
    throw new Error('Invalid review target');
  }
  const [a, p] = await Promise.all([
    appleReview(target, reader('Apple', apple, request)),
    playReview(target, reader('Play', play, request)),
  ]);
  return { apple: a, play: p };
}

type Env = (name: string) => string | undefined;
async function tokens(env: Env, request: typeof fetch) {
  const account = JSON.parse(env('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON') || '{}') as ServiceAccount;
  if (
    account.token_uri !== 'https://oauth2.googleapis.com/token' || !account.client_email ||
    !account.private_key
  ) throw new Error('Review access unavailable');
  const token = await ascTokens(
    env('ASC_KEY_P8') || '',
    env('ASC_KEY_ID') || '',
    env('ASC_ISSUER_ID') || '',
  );
  const play = await playAccessToken(account, (url, opts) =>
    request(url, {
      ...opts,
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    }));
  return { apple: await token(), play };
}

export async function monitor(
  target: Target,
  env: Env,
  request = fetch,
): Promise<Snapshot | { unavailable: true }> {
  try {
    const { apple, play } = await tokens(env, request);
    return await inspect(target, apple, play, request);
  } catch (error) {
    unverified(error);
    return { unavailable: true };
  }
}

// A manual check may use a version already on sale. Only report whether
// the four resources are readable. The result is never a guard observation.
interface Access {
  apple: boolean;
  play: boolean;
}
function validInput(version: string, build: string): boolean {
  return /^\d{1,10}\.\d{1,10}\.\d{1,10}$/.test(version) &&
    /^[1-9]\d{0,9}$/.test(build) && Number(build) <= 2100000000;
}
export async function checkAccess(
  version: string,
  build: string,
  apple: string,
  play: string,
  request = fetch,
): Promise<Access> {
  if (!validInput(version, build)) return { apple: false, play: false };
  const [a, p] = await Promise.all([
    appleVersion(version, reader('Apple', apple, request))
      .then((row) =>
        !!row && row.build?.type === 'builds' && !!row.build.id &&
        row.build.attributes?.version === build && !row.texts.links?.next &&
        ['de-DE', 'en-US'].every((locale) =>
          row.texts.data?.some((r) =>
            r.type === 'appStoreVersionLocalizations' && r.attributes?.locale === locale &&
            typeof r.attributes?.whatsNew === 'string'
          )
        )
      )
      .catch(unverified),
    playSummaries(reader('Play', play, request))
      .then((data) =>
        !data.nextPageToken &&
        !!data.releases?.some((r) =>
          r.track === 'production' && !!r.releaseLifecycleState &&
          r.activeArtifacts?.some((item) => item.versionCode === Number(build))
        )
      )
      .catch(unverified),
  ]);
  return { apple: a, play: p };
}

export async function access(
  version: string,
  build: string,
  env: Env,
  request = fetch,
): Promise<Access> {
  if (!validInput(version, build)) return { apple: false, play: false };
  try {
    const { apple, play } = await tokens(env, request);
    return await checkAccess(version, build, apple, play, request);
  } catch {
    return { apple: false, play: false };
  }
}

if (import.meta.main && Deno.args[0] === '--check-access') {
  const env = (name: string) => Deno.env.get(name);
  const { apple, play } = await access(env('READ_VERSION') || '', env('READ_BUILD') || '', env);
  console.log('Apple reader:', apple ? 'verified' : 'unverified');
  console.log('Play reader:', play ? 'verified' : 'unverified');
  if (!apple || !play) Deno.exitCode = 1;
} else if (import.meta.main) {
  const target = await new Response(Deno.stdin.readable).json() as Target;
  console.log(JSON.stringify(await monitor(target, (name) => Deno.env.get(name))));
}
