import { Buffer } from 'node:buffer';
import { change, github, Refusal } from './github.mjs';
import { digest, sha } from './policy.mjs';
import { pathsFor, repairFiles } from './repair.mjs';
import { activeJob } from './worker.mjs';

export async function readSource(job, read) {
  read ||= await github('inspect');
  const main = await read('/commits/main');
  if (!sha(main.sha)) throw new Refusal(409, 'Main is unavailable');
  const { source, test } = pathsFor(job.target, job.build);
  const tree = await read('/git/trees/' + main.commit.tree.sha + '?recursive=1');
  const selected = tree.tree.find(f => f.path === source);
  if (tree.truncated || !selected || selected.mode !== '100644' || selected.type !== 'blob' ||
      selected.size > 60000 || tree.tree.some(f => f.path === test)) throw new Refusal(409, 'Source needs manual review');
  const blob = await read('/git/blobs/' + selected.sha);
  if (blob.encoding !== 'base64' || blob.sha !== selected.sha) throw new Refusal(409, 'Source changed');
  return { base: main.sha, tree: main.commit.tree.sha, source: Buffer.from(blob.content, 'base64').toString('utf8') };
}

export function evidence(job, current, payload) {
  if (current.base !== payload.base) throw new Refusal(409, 'Main moved');
  const tree = repairFiles(job, current.source, payload.answer).map(item => ({ ...item, type: 'blob', mode: '100644' }));
  const title = 'Prevent a crash in ' + job.feature + ' on ' + job.platform;
  const body = 'A registered worker proposed this bounded change for a previously approved issue. ' +
    'CI checks that the new test fails against the old source and passes on the proposed version.\n\n' +
    '## Changelog\n\nfixed\nde: Wir haben einen Absturz in der App behoben.\nen: We fixed a crash in the app.';
  return { tree, title, body };
}

// The Mac cannot choose the repository, ref, files, parent or PR metadata.
// Publish once only. No patch from the agent is executed in this process.
export async function propose(job, key, payload) {
  const current = await readSource(job);
  const { tree, title, body } = evidence(job, current, payload);
  const write = await github('publish');
  const next = await write('/git/trees', 'POST', { 'base_tree': current.tree, tree });
  const commit = await write('/git/commits', 'POST', {
    message: title + '\n\n' + body, tree: next.sha, parents: [current.base],
  });
  await change('Bind a scoped repair to the verified base and tree', s => {
    const { grant, row } = activeJob(s, key, job.branch, Date.now());
    if (row.status !== 'publishing' || !sha(commit.sha) || grant.publishedHead) throw new Refusal(409, 'Already used');
    Object.assign(grant, { publishedHead: commit.sha, publishedBase: current.base,
      publishedTitle: title, publishedDescription: digest(body) });
    row.status = 'proposed';
  });
  await write('/git/refs', 'POST', { ref: 'refs/heads/' + job.branch, sha: commit.sha });
  const pr = await write('/pulls', 'POST', { title, body, head: job.branch, base: 'main' });
  return { number: pr.number };
}
