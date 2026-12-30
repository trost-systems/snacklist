import { assert, assertEquals, assertRejects } from 'jsr:@std/assert@^1';
import { access, checkAccess, inspect, monitor, readFailure } from './review_watch.ts';

const target = { version: '1.0.6', build: 1717, notes: { de: 'Verbessert', en: 'Improved' } };
function release(versionCode: number, state: string) {
  return {
    track: 'production',
    releaseLifecycleState: 'RELEASE_LIFECYCLE_STATE_' + state,
    activeArtifacts: [{ versionCode }],
  };
}
function fixture() {
  const apple = {
    id: 'version-1',
    type: 'appStoreVersions',
    attributes: {
      platform: 'IOS',
      versionString: target.version,
      releaseType: 'MANUAL',
      appVersionState: 'IN_REVIEW',
    },
  };
  const build = {
    type: 'builds',
    id: 'valid-build',
    attributes: { processingState: 'VALID', expired: false, version: '1717' },
  };
  const notes = [{
    type: 'appStoreVersionLocalizations',
    attributes: { locale: 'de-DE', whatsNew: 'Verbessert' },
  }, {
    type: 'appStoreVersionLocalizations',
    attributes: { locale: 'en-US', whatsNew: 'Improved' },
  }];
  const play = release(target.build, 'IN_REVIEW');
  const releases = [release(1701, 'PUBLISHED'), play];
  const versions = [apple];
  const reads: string[] = [];
  const request: typeof fetch = (input, init) => {
    assertEquals(init?.method, 'GET');
    assertEquals(init?.redirect, 'error');
    assert(init?.signal);
    const url = new URL(String(input));
    const host = url.hostname;
    const google = host === 'androidpublisher.googleapis.com';
    assert(google || host === 'api.appstoreconnect.apple.com');
    assertEquals(
      new Headers(init.headers).get('authorization'),
      google ? 'Bearer play-read' : 'Bearer apple-read',
    );
    reads.push(url.pathname);
    if (google) {
      assertEquals(
        url.pathname,
        '/androidpublisher/v3/applications/com.snacklist.app/tracks/production/releases',
      );
      return Promise.resolve(Response.json({ releases }));
    }
    if (url.pathname === '/v1/apps/6832756448/appStoreVersions') {
      assertEquals(url.searchParams.get('filter[versionString]'), target.version);
      assertEquals(url.searchParams.get('filter[platform]'), 'IOS');
      return Promise.resolve(Response.json({ data: versions }));
    }
    if (url.pathname === '/v1/appStoreVersions/version-1/build') {
      return Promise.resolve(Response.json({ data: build }));
    }
    assertEquals(url.pathname, '/v1/appStoreVersions/version-1/appStoreVersionLocalizations');
    return Promise.resolve(Response.json({ data: notes }));
  };
  return { apple, build, notes, play, releases, versions, reads, request };
}
const observe = (f: ReturnType<typeof fixture>) =>
  inspect(target, 'apple-read', 'play-read', f.request);

Deno.test('access rehearsal reads the same four resources without claiming any release status', async () => {
  const f = fixture();
  // An already public version is useful when commissioning the monitor.
  f.apple.attributes.appVersionState = 'READY_FOR_DISTRIBUTION';
  f.apple.attributes.releaseType = 'AFTER_APPROVAL';
  f.play.releaseLifecycleState = 'RELEASE_LIFECYCLE_STATE_PUBLISHED';
  const check = () => checkAccess(target.version, '1717', 'apple-read', 'play-read', f.request);
  assertEquals(await check(), { apple: true, play: true });
  assertEquals(f.reads.length, 4);
  assertEquals(await observe(f), { apple: 'blocked', play: 'blocked' });
  f.build.attributes.version = '1716';
  assertEquals(await check(), { apple: false, play: true });
  f.build.attributes.version = '1717';
  f.play.activeArtifacts = [{ versionCode: 1718 }];
  assertEquals(await check(), { apple: true, play: false });
  f.notes.pop();
  assertEquals(await check(), { apple: false, play: false });
});

Deno.test('access rehearsal withholds credentials on invalid input and redacts failed requests', async () => {
  const f = fixture();
  const failed = { apple: false, play: false };
  for (
    const [v, n] of [
      ['1.0&x=y', '1717'],
      ['1.0.6', '1717\n'],
      ['1.0.6', '1e3'],
      ['1.0.6', '0'],
      ['1.0.6', '2100000001'],
      ['1.0.6', '01717'],
    ] as const
  ) {
    let read = false;
    assertEquals(
      await access(v, n, () => {
        read = true;
        return '';
      }, f.request),
      failed,
    );
    assert(!read);
  }
  assertEquals(await access(target.version, '1717', () => undefined, f.request), failed);
  assertEquals(f.reads, []);
  for (const host of ['apple', 'play']) {
    const request: typeof fetch = (path, init) => {
      if (String(path).includes(host === 'apple' ? '/appStoreVersionLocalizations' : '/tracks/')) {
        return Promise.reject(new Error('private provider response'));
      }
      return f.request(path, init);
    };
    assertEquals(await checkAccess(target.version, '1717', 'apple-read', 'play-read', request), {
      apple: host !== 'apple',
      play: host !== 'play',
    });
  }
});

Deno.test('the two review orders require the exact manual, held pair', async () => {
  for (
    const [apple, play, a, p] of [
      ['WAITING_FOR_REVIEW', 'IN_REVIEW', 'review', 'review'],
      ['ACCEPTED', 'APPROVED_NOT_PUBLISHED', 'review', 'managed'],
      ['PENDING_DEVELOPER_RELEASE', 'IN_REVIEW', 'ready', 'review'],
      ['PENDING_DEVELOPER_RELEASE', 'APPROVED_NOT_PUBLISHED', 'ready', 'managed'],
    ] as const
  ) {
    const f = fixture();
    f.apple.attributes.appVersionState = apple;
    f.play.releaseLifecycleState = 'RELEASE_LIFECYCLE_STATE_' + play;
    assertEquals(await observe(f), { apple: a, play: p });
    assertEquals(f.reads.length, 4);
  }
});

Deno.test('Apple-first polls skip Google OAuth and the track GET only during a verified review', async () => {
  const f = fixture();
  const waiting = { ...target, deferPlay: true };
  let issues = 0;
  const issue = () => {
    issues++;
    return Promise.resolve('play-read');
  };
  const read = (input = waiting) => inspect(input, 'apple-read', issue, f.request);
  assertEquals(await read(), { apple: 'review', play: 'deferred' });
  assertEquals(issues, 0);
  assertEquals(f.reads.length, 3);
  assertEquals(f.reads.filter((p) => p.includes('/tracks/')), []);
  for (const other of [{ awaitingPlay: true }, { awaitingApple: true }, { deferPlay: false }]) {
    assertEquals(await read({ ...waiting, ...other }), { apple: 'review', play: 'review' });
  }
  f.build.attributes.version = '1716';
  assertEquals((await read()).apple, 'blocked');
  f.build.attributes.version = '1717';
  f.apple.attributes.appVersionState = 'PENDING_DEVELOPER_RELEASE';
  assertEquals(await read(), { apple: 'ready', play: 'review' });
  f.releases.pop();
  assertEquals(await read(), { apple: 'ready', play: 'absent' });
  assertEquals(issues, 6);
  assertEquals(f.reads.filter((p) => p.includes('/tracks/')).length, 6);
  await assertRejects(
    () =>
      inspect(
        waiting,
        'apple-read',
        issue,
        (url, opts) =>
          String(url).includes('/tracks/')
            ? Promise.resolve(new Response(null, { status: 403 }))
            : f.request(url, opts),
      ),
    Error,
    'HTTP 403',
  );
});

Deno.test('a different, automatically released or rejected Apple submission stops the watch', async () => {
  const changes: ((f: ReturnType<typeof fixture>) => void)[] = [
    (f) => f.apple.attributes.platform = 'TV_OS',
    (f) => f.apple.attributes.versionString = '1.0.7',
    (f) => f.apple.attributes.releaseType = 'AFTER_APPROVAL',
    (f) => f.apple.attributes.appVersionState = 'REJECTED',
    (f) => f.apple.attributes.appVersionState = 'READY_FOR_DISTRIBUTION',
    (f) => f.apple.id = '../other',
    (f) => f.build.attributes.version = '1716',
    (f) => f.build.attributes.expired = true,
    (f) => f.build.attributes.processingState = 'PROCESSING',
    (f) => f.notes.pop(),
    (f) =>
      f.notes.reverse().push({
        type: 'appStoreVersionLocalizations',
        attributes: { locale: 'de-DE', whatsNew: 'Changed' },
      }),
    (f) => {
      for (const r of f.notes) r.attributes.whatsNew = 'Other';
    },
    (f) => f.versions.push(f.apple),
    (f) => f.versions.pop(),
  ];
  for (const change of changes) {
    const f = fixture();
    change(f);
    assertEquals((await observe(f)).apple, 'blocked');
  }
});

Deno.test('Play requires one held production artifact with no other pending changes', async () => {
  const changes: ((f: ReturnType<typeof fixture>) => void)[] = [
    (f) => f.play.activeArtifacts.push({ versionCode: 1718 }),
    (f) => f.play.activeArtifacts.pop(),
    (f) => f.releases.push(release(1718, 'IN_REVIEW')),
    (f) => f.releases.push(release(1718, 'PUBLISHED')),
    (f) => f.releases.push(f.play),
    (f) => f.releases.splice(0),
    (f) => f.play.track = 'internal',
    (f) => f.play.releaseLifecycleState = 'RELEASE_LIFECYCLE_STATE_PUBLISHED',
    (f) => f.play.releaseLifecycleState = 'RELEASE_LIFECYCLE_STATE_NOT_APPROVED',
    (f) => f.play.releaseLifecycleState = 'RELEASE_LIFECYCLE_STATE_NOT_SENT_FOR_REVIEW',
    (f) => f.play.releaseLifecycleState = 'UNKNOWN',
  ];
  for (const change of changes) {
    const f = fixture();
    change(f);
    assertEquals((await observe(f)).play, 'blocked');
  }
  const f = fixture();
  f.releases.pop();
  assertEquals((await observe(f)).play, 'absent');
});

Deno.test('store read failures identify the reader without exposing response or request data', async () => {
  const cases: [string, string, () => Promise<Response>][] = [
    ['Apple', 'access', () => Promise.resolve(new Response('private response', { status: 403 }))],
    ['Play', 'HTTP 401', () => Promise.resolve(new Response('private response', { status: 401 }))],
    ['Play', 'HTTP 403', () => Promise.resolve(new Response('private response', { status: 403 }))],
    [
      'Play',
      'rate limit',
      () => Promise.resolve(new Response('private response', { status: 429 })),
    ],
    ['Apple', 'provider', () => Promise.resolve(new Response('private response', { status: 503 }))],
    ['Play', 'transport', () => Promise.reject(new Error('private response'))],
    ['Apple', 'invalid JSON', () => Promise.resolve(new Response('private response'))],
    [
      'Play',
      'bad request',
      () => Promise.resolve(new Response('private response', { status: 400 })),
    ],
    ['Play', 'not found', () => Promise.resolve(new Response('private response', { status: 404 }))],
    ['Play', 'request', () => Promise.resolve(new Response('private response', { status: 302 }))],
  ];
  for (const [store, reason, fail] of cases) {
    const f = fixture();
    let attempts = 0;
    const request: typeof fetch = (input, init) => {
      if (String(input).includes(store === 'Apple' ? '/build' : '/tracks/production/')) {
        attempts++;
        return fail();
      }
      return f.request(input, init);
    };
    const error = await assertRejects(
      () => inspect(target, 'apple-read', 'play-read', request),
      Error,
    );
    assertEquals(error.message, 'Review status unavailable (' + store + ', ' + reason + ')');
    const expected = ['transport', 'provider', 'rate limit'].includes(reason)
      ? 'temporary'
      : reason === 'HTTP 403'
      ? 'forbidden'
      : ['access', 'HTTP 401'].includes(reason)
      ? 'access'
      : 'invalid';
    assertEquals(readFailure(error), expected);
    assertEquals(attempts, 1);
  }
});

Deno.test('Play 403 logs fixed categories only, without retrying or trusting the provider message', async () => {
  const detail = (reason: string) => ({
    '@type': 'type.googleapis.com/google.rpc.ErrorInfo',
    domain: 'googleapis.com',
    reason,
    metadata: { credential: 'private metadata' },
  });
  const samples: [object, string][] = [
    [{ errors: [{ reason: 'insufficientPermissions' }] }, 'HTTP 403 permission'],
    [{ errors: [{ reason: 'permissionDenied' }] }, 'HTTP 403 permission'],
    [{ errors: [{ reason: 'accessNotConfigured' }] }, 'HTTP 403 API disabled'],
    [{ errors: [{ reason: 'userRateLimitExceeded' }] }, 'HTTP 403 quota'],
    [{ details: [detail('ACCESS_TOKEN_SCOPE_INSUFFICIENT')] }, 'HTTP 403 OAuth scope'],
    [{ details: [detail('SERVICE_DISABLED')] }, 'HTTP 403 API disabled'],
    [
      { details: [detail('RATE_LIMIT_EXCEEDED')], errors: [{ reason: 'quotaExceeded' }] },
      'HTTP 403 quota',
    ],
    [{ errors: [{ reason: 'permissionDenied' }], details: [detail('QUOTA_EXCEEDED')] }, 'HTTP 403'],
    [{ details: [{ ...detail('SERVICE_DISABLED'), domain: 'unknown' }] }, 'HTTP 403'],
    [{ details: [{ ...detail('SERVICE_DISABLED'), '@type': 'other' }] }, 'HTTP 403'],
    [{ code: 401, errors: [{ reason: 'quotaExceeded' }] }, 'HTTP 403'],
    [{ status: 'PERMISSION_DENIED', errors: [{ reason: 'private text' }] }, 'HTTP 403'],
    [{ errors: [null, 2, { reason: 'toString' }], details: [false, null, 'scope'] }, 'HTTP 403'],
    [{ errors: [{ reason: 'permissionDenied' }], message: 'x'.repeat(8192) }, 'HTTP 403'],
  ];
  for (const [fields, label] of samples) {
    const f = fixture();
    let attempts = 0;
    let refreshes = 0;
    const request: typeof fetch = (path, init) => {
      if (!String(path).includes('/tracks/')) return f.request(path, init);
      attempts++;
      return Promise.resolve(Response.json({
        error: { code: 403, message: 'private message', ...fields },
      }, { status: 403 }));
    };
    const error = await assertRejects(
      () =>
        inspect(target, 'apple-read', 'play-read', request, () => {
          refreshes++;
          return Promise.resolve('never');
        }),
      Error,
    );
    assertEquals(error.message, 'Review status unavailable (Play, ' + label + ')');
    assertEquals(
      readFailure(error),
      label === 'HTTP 403' ? 'forbidden' : label === 'HTTP 403 quota' ? 'quota' : 'access',
    );
    assertEquals([attempts, refreshes], [1, 0]);
  }
});

Deno.test('oversized Play denials cancel the stream without waiting for another chunk', async () => {
  let cancelled = false;
  const f = fixture();
  const request: typeof fetch = (path, init) => {
    if (!String(path).includes('/tracks/')) return f.request(path, init);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(4096));
        controller.enqueue(new Uint8Array(4097));
      },
      cancel() {
        cancelled = true;
      },
    });
    return Promise.resolve(new Response(body, { status: 403 }));
  };
  const error = await assertRejects(
    () => inspect(target, 'apple-read', 'play-read', request),
    Error,
  );
  assertEquals(error.message, 'Review status unavailable (Play, HTTP 403)');
  assert(cancelled);
});

Deno.test('a temporary outage cannot conceal an access denial or a mismatched build', async () => {
  for (const mismatch of [true, false]) {
    const f = fixture();
    f.build.attributes.version = '1700';
    const request: typeof fetch = (path, init) => {
      if (String(path).includes('/tracks/')) {
        return Promise.resolve(
          mismatch ? new Response(null, { status: 503 }) : Response.json({
            error: { code: 403, errors: [{ reason: 'insufficientPermissions' }] },
          }, { status: 403 }),
        );
      }
      if (mismatch) return f.request(path, init);
      return Promise.reject(new Error('private response'));
    };
    const error = await assertRejects(() => inspect(target, 'apple-read', 'play-read', request));
    assertEquals(readFailure(error), mismatch ? 'invalid' : 'access');
  }
  assertEquals(readFailure({ problem: 'transport' }), undefined);
});

Deno.test('only a Play 401 gets one confirmation for the same held build', async () => {
  for (const changed of [false, true]) {
    const f = fixture();
    const candidate = structuredClone(target);
    const track: string[] = [];
    let refreshes = 0;
    const request: typeof fetch = (path, init) => {
      if (String(path).includes('/tracks/')) {
        track.push(String(path));
        if (track.length === 1) {
          assertEquals(init?.method, 'GET');
          assertEquals(init?.redirect, 'error');
          assertEquals(new Headers(init?.headers).get('authorization'), 'Bearer stale-read');
          return Promise.resolve(new Response('private response', { status: 401 }));
        }
      }
      return f.request(path, init);
    };
    const result = await inspect(candidate, 'apple-read', 'stale-read', request, () => {
      refreshes++;
      assertEquals(f.reads.length, 3);
      if (changed) {
        candidate.build++;
        f.play.activeArtifacts = [{ versionCode: candidate.build }];
      }
      return Promise.resolve('play-read');
    });
    assertEquals(result, { apple: 'review', play: changed ? 'blocked' : 'review' });
    assertEquals(refreshes, 1);
    assertEquals(track.length, 2);
    assertEquals(track[0], track[1]);
    assertEquals(f.reads.length, 4);
  }
});

Deno.test('a denial, bad evidence or failed fresh token cannot start a retry loop', async () => {
  for (
    const [first, second, mode, reason, attempts] of [
      [403, 200, 'fresh', 'HTTP 403', 1],
      [429, 200, 'fresh', 'rate limit', 1],
      [503, 200, 'fresh', 'provider', 1],
      [401, 200, 'wrong Apple build', 'HTTP 401', 1],
      [401, 200, 'unchanged', 'unchanged OAuth token', 1],
      [401, 401, 'fresh', 'HTTP 401', 2],
      [401, 403, 'fresh', 'HTTP 403', 2],
      [401, 200, 'fresh', 'invalid JSON', 2],
    ] as const
  ) {
    const f = fixture();
    if (mode === 'wrong Apple build') f.build.attributes.version = '1716';
    let refreshes = 0;
    let gets = 0;
    const request: typeof fetch = (path, init) => {
      if (!String(path).includes('/tracks/')) return f.request(path, init);
      const status = ++gets === 1 ? first : second;
      return Promise.resolve(new Response('private failure details', { status }));
    };
    const error = await assertRejects(
      () =>
        inspect(target, 'apple-read', 'stale-read', request, () => {
          refreshes++;
          return Promise.resolve(mode === 'unchanged' ? 'stale-read' : 'play-read');
        }),
      Error,
    );
    assertEquals(error.message, 'Review status unavailable (Play, ' + reason + ')');
    assertEquals(gets, attempts);
    assertEquals(refreshes, first === 401 && mode !== 'wrong Apple build' ? 1 : 0);
  }
});

Deno.test('after consent, PUBLISHED on the exact build only prompts a fresh full check', async () => {
  const f = fixture();
  f.apple.attributes.appVersionState = 'PENDING_DEVELOPER_RELEASE';
  f.play.releaseLifecycleState = 'RELEASE_LIFECYCLE_STATE_PUBLISHED';
  const read = () =>
    inspect({ ...target, awaitingPlay: true }, 'apple-read', 'play-read', f.request);
  assertEquals(await read(), { apple: 'ready', play: 'reported' });
  assertEquals((await observe(f)).play, 'blocked');
  f.play.activeArtifacts.push({ versionCode: 1716 });
  assertEquals((await read()).play, 'blocked');
  f.play.activeArtifacts.pop();
  f.releases.push(release(1718, 'IN_REVIEW'));
  assertEquals((await read()).play, 'blocked');
});

Deno.test('only distribution monitoring can report Apple public after checking build, hold and texts', async () => {
  const f = fixture();
  f.play.releaseLifecycleState = 'RELEASE_LIFECYCLE_STATE_PUBLISHED';
  const read = () =>
    inspect(
      { ...target, awaitingApple: true, awaitingPlay: true },
      'apple-read',
      'play-read',
      f.request,
    );
  f.apple.attributes.appVersionState = 'PROCESSING_FOR_DISTRIBUTION';
  assertEquals(await read(), { apple: 'processing', play: 'reported' });
  assertEquals((await observe(f)).apple, 'blocked');
  f.apple.attributes.appVersionState = 'READY_FOR_DISTRIBUTION';
  assertEquals(await read(), { apple: 'reported', play: 'reported' });
  const early = await inspect(
    { ...target, awaitingPlay: true },
    'apple-read',
    'play-read',
    f.request,
  );
  assertEquals(early.apple, 'blocked');
  f.build.attributes.version = '1716';
  assertEquals((await read()).apple, 'blocked');
  f.build.attributes.version = '1717';
  f.apple.attributes.releaseType = 'AFTER_APPROVAL';
  assertEquals((await read()).apple, 'blocked');
});

Deno.test('fail closed on untrusted paths, missing credentials, redirects and inaccessible data', async () => {
  const f = fixture();
  await assertRejects(() =>
    inspect({ ...target, version: '1.0.6&include=apps' }, 'apple-read', 'play-read', f.request)
  );
  assertEquals(f.reads, []);
  for (const status of [301, 401, 403, 429, 500]) {
    await assertRejects(
      () =>
        inspect(target, 'apple-read', 'play-read', () =>
          Promise.resolve(
            new Response('private failure details', { status }),
          )),
      Error,
      'Review status unavailable',
    );
  }
  let requests = 0;
  const unexpected = () => {
    requests++;
    return Promise.reject(new Error('unexpected network request'));
  };
  for (
    const value of [
      undefined,
      '{}',
      JSON.stringify({
        token_uri: 'https://example.org/token',
        client_email: 'user',
        private_key: 'fake',
      }),
    ]
  ) {
    assertEquals(await monitor(target, () => value, unexpected), {
      unavailable: true,
      failure: 'access',
    });
  }
  assertEquals(requests, 0);
});

Deno.test('a token refresh cannot enable publication tracking on another decision', async () => {
  for (const awaitingPlay of [false, true]) {
    const f = fixture();
    f.apple.attributes.appVersionState = 'PENDING_DEVELOPER_RELEASE';
    f.play.releaseLifecycleState = 'RELEASE_LIFECYCLE_STATE_PUBLISHED';
    const candidate = { ...target, awaitingPlay };
    let reads = 0;
    const request: typeof fetch = (path, init) => {
      if (String(path).includes('/tracks/') && ++reads === 1) {
        return Promise.resolve(new Response(null, { status: 401 }));
      }
      return f.request(path, init);
    };
    const result = await inspect(candidate, 'apple-read', 'expired', request, () => {
      candidate.awaitingPlay = !awaitingPlay;
      return Promise.resolve('play-read');
    });
    assertEquals(reads, 2);
    assertEquals(result, { apple: 'ready', play: awaitingPlay ? 'reported' : 'blocked' });
  }
});
