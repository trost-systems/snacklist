// Links stay visible until the compact menu works, including when scripts are disabled.
(() => {
  const header = document.querySelector('.site-header');
  const menu = header.querySelector('.nav-toggle');
  const compact = matchMedia('(max-width: 719px)');
  const expand = (value) => menu.setAttribute('aria-expanded', String(value));
  const open = () => menu.getAttribute('aria-expanded') === 'true';
  menu.addEventListener('click', () => expand(!open()));
  header.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && compact.matches && open()) {
      expand(false);
      menu.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (open() && !menu.contains(event.target)) expand(false);
  });
  compact.addEventListener('change', () => {
    // When resizing with keyboard focus on a link, keep it in reach.
    expand(compact.matches && Boolean(header.querySelector('nav :focus')));
  });
  menu.hidden = false;
})();
