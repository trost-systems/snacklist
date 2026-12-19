import process from 'node:process';
import { guard } from './production.mjs';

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
const response = await fetch('https://eu.posthog.com/api/projects/319492/query/', {
  method: 'POST', redirect: 'error', signal: AbortSignal.timeout(60000),
  headers: { Authorization: 'Bearer ' + process.env.POSTHOG_PERSONAL_API_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: { kind: 'HogQLQuery', query }, refresh: 'force_blocking' }),
});
if (!response.ok) throw new Error('Release health query unavailable (' + response.status + ')');
const { results, error } = await response.json();
if (error || !Array.isArray(results) || results.length > 50) throw new Error('Release health needs investigation');
const { received } = await guard({ rows: results, run: process.env.RELEASE_RUN }, 'signals');
if (!received) throw new Error('Health report not accepted');
console.log('Release health checked.');
