// Public navigation only. Never put a decision, a title or a credential in a link.
export function reviewHash(row) {
  return Number.isSafeInteger(row?.number) && row.number > 0 &&
    typeof row.head === 'string' && /^[a-f0-9]{40}$/.test(row.head)
    ? '#pr-' + row.number + '-' + row.head : '';
}

export function readReview(hash) {
  if (typeof hash !== 'string' || !hash.startsWith('#pr-')) return;
  const [, number, head] = hash.split('-', 3);
  const row = { number: Number(number), head };
  if (reviewHash(row) === hash) return row;
}
