// Runs in a script-only frame with an opaque origin. Share display settings
// and intrinsic height only. The parent never passes review notes into a frame.
(() => {
  const { options } = globalThis.marketExample;
  const tell = (data) => globalThis.parent.postMessage({ kind: 'market-preview', ...data }, '*');
  for (const button of document.querySelectorAll('button')) {
    if (Object.entries(button.dataset).some(([k, v]) => options[k] === v)) button.click();
  }
  if (options.details) document.querySelector('details').open = true;
  const demo = globalThis.marketExample;
  if (demo.purchased) {
    const list = document.querySelector('[data-market="' + options.variant + '"] .list');
    list.setAttribute('role', 'group');
    list.dataset.fill = demo.fill;
    const checkboxes = [];
    const count = () => {
      list.querySelector('.store b').textContent = String(checkboxes.filter((item) => !item.checked).length);
    };
    for (const [row, item] of list.querySelectorAll('.row').entries()) {
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = demo.purchased[row];
      box.setAttribute('aria-label', item.querySelector('.label').textContent);
      box.onchange = () => {
        count();
        tell({ row, checked: box.checked });
      };
      item.querySelector('i').replaceWith(box);
      checkboxes.push(box);
    }
    count();
  }
  globalThis.addEventListener('message', (event) => {
    if (event.source !== globalThis.parent || event.data?.kind !== 'market-switch') return;
    const { field, value } = event.data;
    if (!['variant', 'choice'].includes(field)) return;
    for (const button of document.querySelectorAll('button')) {
      if (button.dataset[field] === value) button.click();
    }
  });
  document.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (button) tell({ options: { ...button.dataset } });
  });
  document.querySelector('details')?.addEventListener(
    'toggle',
    (event) => tell({ options: { details: event.target.open } }),
  );
  let last = 0;
  function fit() {
    const height = Math.ceil(document.body.getBoundingClientRect().height);
    if (height > 0 && height !== last) {
      last = height;
      tell({ height });
    }
  }
  new ResizeObserver(fit).observe(document.body);
  document.fonts.ready.then(fit);
  fit();
})();
