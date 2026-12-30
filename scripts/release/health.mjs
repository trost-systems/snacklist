import process from 'node:process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkedRolloutLabel, guard } from './production.mjs';
import { github, testedCandidate } from './candidate.mjs';

// The query is constant. Do not fetch error messages, stack traces,
// identifiers of affected users, or user-supplied feedback for the guard.
const query = `SELECT issue, version, platform, count() AS total, uniqExact(actor) AS affected,
  argMax(source, occurred), argMax(line, occurred), argMax(category, occurred), toUnixTimestamp(max(occurred)), uniqExactIf(actor, outside)
FROM (
  SELECT issue, version, platform, actor, occurred, outside,
    extract(JSONExtractString(frame, 'source'), '([a-z][a-z0-9_]{0,80}[.]dart)$') AS source,
    if(JSONExtractInt(frame, 'line') BETWEEN 1 AND 100000, JSONExtractInt(frame, 'line'), 0) AS line,
    if(error IN ('NullError','TypeError','_TypeError','StateError','RangeError','AssertionError','FormatException','FlutterError','NoSuchMethodError','Exception'), error, 'Other') AS category
  FROM (
    SELECT properties.$exception_issue_id AS issue, properties.app_version AS version,
      properties.platform AS platform, distinct_id AS actor, timestamp AS occurred,
      properties.is_internal = false AS outside,
      JSONExtractString(properties.$exception_list,1,'type') AS error,
      arrayFirst(x -> JSONExtractBool(x,'in_app'),arrayReverse(JSONExtractArrayRaw(properties.$exception_list,1,'stacktrace','frames'))) AS frame
    FROM events WHERE event = '$exception' AND timestamp >= now() - INTERVAL 24 HOUR
      AND properties.$exception_handled = false AND properties.platform IN ('ios','android','web')
  )
)
GROUP BY issue, version, platform ORDER BY total DESC LIMIT 51`;

export async function healthRows(env, request = fetch) {
  const key = env.POSTHOG_QUERY_API_KEY?.trim();
  if (!key) throw new Error('Set POSTHOG_QUERY_API_KEY in ops with Query Read for project 319492');
  const response = await request('https://eu.posthog.com/api/projects/319492/query/', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(60000),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query }, refresh: 'force_blocking' }),
  });
  if (!response.ok) throw new Error('Release health query unavailable (' + response.status + ')');
  const { results, error } = await response.json();
  if (error || !Array.isArray(results) || results.length > 50) throw new Error('Release health needs investigation');
  return results;
}

export function watchPlan(report, env) {
  const { received, requestReview, watch, submission, rollout, delivery } = report;
  if (delivery !== undefined && (delivery !== true || received !== true || submission !== true ||
      requestReview !== false || rollout !== undefined || watch)) throw new Error('Invalid automatic publisher mode');
  if (!received || ((watch || submission) && requestReview !== false) || (watch && submission)) {
    throw new Error('Invalid release health response');
  }
  if (rollout !== undefined) {
    if (received !== true || requestReview !== true || (watch !== undefined && watch !== null && watch !== false) ||
        (submission !== undefined && submission !== false)) throw new Error('Invalid rollout mode');
    appendFileSync(env.GITHUB_OUTPUT, 'rollout=' + checkedRolloutLabel(rollout, env) + '\n');
  }
  if (watch) {
    if (!/^[a-f0-9]{64}$/.test(watch.identity) || !Number.isSafeInteger(watch.build) ||
        !/^\d+\.\d+\.\d+$/.test(watch.version)) throw new Error('Invalid review target');
    writeFileSync(join(env.RUNNER_TEMP, 'review-target.json'), JSON.stringify(watch), { flag: 'wx', mode: 0o600 });
  }
  appendFileSync(env.GITHUB_OUTPUT, 'review=' + (requestReview === true) + '\nobserve=' + Boolean(watch) + '\n');
  if (submission === true) appendFileSync(env.GITHUB_OUTPUT, 'submission=true\n');
  if (delivery === true) appendFileSync(env.GITHUB_OUTPUT, 'delivery=true\n');
}

export function watchResult(env) {
  const read = name => JSON.parse(readFileSync(join(env.RUNNER_TEMP, name), 'utf8'));
  const { identity, awaitingPlay, awaitingApple, deferPlay } = read('review-target.json');
  const input = { action: 'observation', identity };
  if (env.REVIEW_OUTCOME === 'success') {
    try {
      const { apple, play, unavailable, failure } = read('review-snapshot.json');
      if (failure !== undefined) {
        if (unavailable === true && apple === undefined && play === undefined &&
            ['temporary', 'forbidden', 'access', 'quota', 'invalid'].includes(failure)) {
          return { ...input, unavailable: true, failure };
        }
        return { ...input, unavailable: true };
      }
      const distribution = awaitingApple === true && awaitingPlay === true && ['processing', 'reported'].includes(apple);
      const deferred = deferPlay === true && !awaitingPlay && !awaitingApple &&
        apple === 'review' && play === 'deferred';
      if (!unavailable && (distribution || ['ready', 'review', 'blocked'].includes(apple)) &&
          (deferred || ['review', 'managed', 'blocked', 'absent'].includes(play) || (awaitingPlay === true && play === 'reported'))) {
        return { ...input, apple, play };
      }
    } catch { /* Missing or malformed responses count as unavailable. */ }
  }
  return { ...input, unavailable: true };
}

// A scheduled retry completes this observation job. Keep actual stops
// visible in Actions, and never describe an unavailable read as verified.
export function watchMessage(snapshot, result, now = Date.now()) {
  if (result.received !== true) throw new Error('Observation not accepted');
  if (!snapshot.unavailable) return result.paused ? 'Check Release Guard before rollout.' : 'Waiting for store review.';
  if (['temporary', 'forbidden'].includes(snapshot.failure) && result.paused === false &&
      Number.isSafeInteger(result.retryAt) && result.retryAt >= now - 60000 && result.retryAt <= now + 31 * 60000) {
    return '::notice::Store status unavailable. Guard scheduled another read-only check for ' +
      new Date(result.retryAt).toISOString() + ' or later.';
  }
  throw new Error('Store review data unavailable. No publisher access requested.');
}

export function checkCrashes(rows, candidate) {
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 10 || typeof row[1] !== 'string' ||
        !/^\d+\.\d+\.\d+\+[1-9]\d*$/.test(row[1]) || !['ios', 'android', 'web'].includes(row[2]) ||
        !Number.isSafeInteger(row[3]) || row[3] < 1) throw new Error('Invalid release health data');
    if (row[1] === candidate.version + '+' + candidate.build) throw new Error('Investigate crashes on this build');
  }
}

export async function checkCandidateHealth(action, candidate, read = healthRows, env = process.env) {
  if (action !== 'cancel') checkCrashes(await read(env), candidate);
}

async function main() {
  if (process.argv[2] === 'direct') {
    const env = process.env;
    const candidate = await testedCandidate(env.RELEASE_RUN, env.EXPECTED_BUILD, github(env.GH_TOKEN));
    await checkCandidateHealth(env.DIRECT_ACTION, candidate);
    appendFileSync(env.GITHUB_OUTPUT, 'candidate=' + JSON.stringify({ ...candidate, checkedAt: Date.now() }) + '\n');
    return;
  }
  if (process.argv[2] === 'observe') {
    const snapshot = watchResult(process.env);
    const result = await guard(snapshot, 'signals');
    console.log(watchMessage(snapshot, result));
    return;
  }
  const rows = await healthRows(process.env);
  if (process.argv[2] === 'refresh') {
    const result = await guard({ action: 'refresh-health', rows }, 'health');
    if (result.received !== true || Object.keys(result).length !== 1) throw new Error('Invalid health refresh response');
    console.log('Release health refreshed.');
    return;
  }
  const result = await guard({ rows, protocol: 'watch-v1', run: process.env.RELEASE_RUN }, 'signals');
  watchPlan(result, process.env);
  console.log('Release health checked.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
