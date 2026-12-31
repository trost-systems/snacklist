import process from 'node:process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { github, testedCandidate } from './candidate.mjs';

// The query is constant. Do not fetch error messages, stack traces,
// identifiers of affected users, or user-supplied feedback.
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  const candidate = await testedCandidate(env.RELEASE_RUN, env.EXPECTED_BUILD, github(env.GH_TOKEN), undefined, env.DIRECT_ACTION);
  await checkCandidateHealth(env.DIRECT_ACTION, candidate);
  appendFileSync(env.GITHUB_OUTPUT, 'candidate=' + JSON.stringify({ ...candidate, checkedAt: Date.now() }) + '\n');
}
