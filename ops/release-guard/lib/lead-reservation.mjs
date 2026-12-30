// Check Guard's private assignment, never a category/checkbox from a PR.
// This is report-only and deliberately has no state-writing dependency.
import { bot, owner } from './github.mjs';

const id = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{16,96}$/.test(value);
const live = (row, now) => row && Number.isSafeInteger(row.issued) && row.issued > 0 &&
  Number.isSafeInteger(row.expires) && row.issued <= now && row.expires > now && !row.revoked;
const taskPath = {
  refactor: /^(?:app\/lib\/(?:list|trip|tips|design|more|review|settings|guides|log)\/[\w/-]+\.dart|app\/test\/[\w/-]+_test\.dart)$/,
  tests: /^(?:app\/test\/[\w/-]+_test\.dart|e2e\/tests\/[\w/-]+\.spec\.ts)$/,
  docs: /^docs\/[\w/-]+\.md$/,
  tooling: /^(?:tool\/hotspots\/[\w/-]+\.(?:py|mjs|md|tsv)|scripts\/ci-timings\.sh)$/,
};

function maintenance(row, entry, direction) {
  const pattern = Object.hasOwn(taskPath, entry.kind) && taskPath[entry.kind];
  return Boolean(pattern && Array.isArray(direction.kinds) && direction.kinds.includes(entry.kind) && Array.isArray(entry.paths) &&
    entry.paths.length > 0 && entry.paths.length <= 50 && new Set(entry.paths).size === entry.paths.length &&
    entry.paths.every(path => typeof path === 'string' && !path.includes('..') && pattern.test(path)) &&
    row.paths.every(path => entry.paths.includes(path)) &&
    (entry.kind !== 'refactor' || row.paths.some(path => path.startsWith('app/lib/'))));
}

function incident(row, entry, state, now) {
  const job = state.jobs?.[entry.job];
  const signal = row.incident;
  if (!signal?.issue || !signal.feature || !id(entry.job) || !job ||
      job.id !== entry.job || !['claimed', 'proposed'].includes(job.status) || job.branch !== row.branch ||
      job.author !== bot || job.issue !== signal.issue || job.feature !== signal.feature ||
      job.build !== entry.build || job.version !== entry.version || job.target !== entry.target ||
      !Number.isSafeInteger(job.build) || job.build <= 0 || !/^\d+\.\d+\.\d+$/.test(job.version) ||
      typeof entry.target !== 'string' || !entry.target.startsWith(signal.feature + '/') ||
      !row.paths.includes('app/lib/' + entry.target) || !row.paths.every(path =>
        path === 'app/lib/' + entry.target || path.startsWith('app/test/' + signal.feature + '/'))) return false;
  const known = [state.last, state.queued, state.releases?.[state.active]];
  const watched = state.watch?.[signal.issue];
  // Existing incident-worker enrollments must remain valid. A job created
  // directly by the Lead controller instead needs its exact assignment.
  const active = job.origin === 'engineering-lead' ? job.assignment === entry.id && !job.revoked :
    live(watched, now) && watched.author === bot && watched.feature === job.feature && watched.target === job.target;
  return active && known.some(r => r?.build === job.build && r?.version === job.version) &&
    Object.values(state.incidents || {}).some(r => r.kind === 'error' && r.status === 'pending' &&
      r.issue === job.issue && r.build === job.build && r.version === job.version && r.platform === job.platform &&
      r.nonInternal >= 2 && r.observedAt === state.health?.at && r.observedAt <= now && r.observedAt > now - 60 * 60000);
}

export function reserved(row, state, now) {
  if (!Number.isSafeInteger(now) || row.hold || row.legal.length || row.manual.length ||
      !Number.isSafeInteger(row.created) || row.created > now) return false;
  const lead = state.lead;
  const receipt = lead?.revisions?.[row.number];
  if (!receipt || receipt.author !== row.author || receipt.sender !== row.author ||
      !['opened', 'synchronize'].includes(receipt.action) || receipt.head !== row.head ||
      receipt.branch !== row.branch || receipt.at < row.created || !Number.isSafeInteger(receipt.at) ||
      receipt.at > now || !id(receipt.delivery)) return false;
  if (row.route === 'dependabot') return row.author === 49699333 && row.branch.startsWith('dependabot/');
  if (row.author !== bot || !id(receipt.assignment)) return false;
  const entry = lead.assignments?.[receipt.assignment];
  if (!live(entry, now) || entry.id !== receipt.assignment || entry.route !== row.route ||
      entry.issued > row.created || entry.origin !== 'engineering-lead' || entry.author !== bot ||
      entry.branch !== row.branch || entry.pull !== row.number || entry.head !== row.head ||
      entry.expires - entry.issued > 48 * 3600000 || !id(entry.direction)) return false;
  const direction = lead.directions?.[entry.direction];
  if (!live(direction, now) || direction.id !== entry.direction || direction.approvedBy !== owner ||
      direction.issued > entry.issued || direction.expires < entry.expires || direction.route !== row.route) return false;
  if (row.route === 'maintenance') return maintenance(row, entry, direction);
  return row.route === 'posthog' && incident(row, entry, state, now);
}
