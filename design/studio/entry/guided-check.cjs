// Runs in the offline walkthrough. The captured surface is 358 logical pixels wide.
async function inspectFrame() {
  const box = document.querySelector('#capture').getBoundingClientRect();
  const problems = [];
  if (document.documentElement.scrollWidth > innerWidth) problems.push('horizontal overflow');
  let edge = box.top;
  for (const img of document.querySelectorAll('#capture img')) {
    await img.decode();
    const rect = img.getBoundingClientRect();
    if (img.naturalWidth < 358 || Math.abs(rect.top - edge) > 1 || Math.abs(rect.width - box.width) > 1) {
      problems.push('bad crop');
    }
    edge = rect.bottom;
  }
  if (Math.abs(edge - box.bottom) > 1) problems.push('incomplete frame');
  const hits = [];
  for (const button of document.querySelectorAll('button:not([hidden])')) {
    if (!button.getClientRects().length) continue;
    const b = button.getBoundingClientRect();
    if (!button.matches('.hit')) {
      if (b.height < 43.9 || button.scrollWidth > button.clientWidth + 1) problems.push(button.textContent);
      continue;
    }
    if (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 ||
        b.bottom > box.bottom + 1 || Math.min(b.width, b.height) * 358 / box.width < 47.8) {
      problems.push(button.dataset.action);
    }
    for (const a of hits) {
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) problems.push('overlap');
    }
    hits.push(b);
  }
  return problems;
}


module.exports = { inspectFrame };
