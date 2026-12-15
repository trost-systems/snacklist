// ChatGPT on the landing page follows docs/store/BRAND_LIVE.md (BN-1
// point 1). The row stays no until Ops' day-of check; a missing file counts
// as no, so a test repo that does not carry the table hides the section.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** True when [markdown] marks ChatGPT Live=yes. */
export function chatgptListed(markdown) {
  const row = markdown.split('\n').find((line) => line.startsWith('| ChatGPT |'));
  if (!row) return false;
  return row.split('|').map((cell) => cell.trim())[2] === 'yes';
}

/** The ChatGPT row of docs/store/BRAND_LIVE.md in [repoDir]. Missing file: false. */
export function chatgptLive(repoDir) {
  try {
    return chatgptListed(readFileSync(join(repoDir, 'docs/store/BRAND_LIVE.md'), 'utf8'));
  } catch (error) {
    if (error && error.code === 'ENOENT') return false;
    throw error;
  }
}
