// The copy button: shown only where the clipboard API exists; its strings live in the HTML.
const button = document.querySelector('.copy-button');
const address = document.querySelector('.field');
const status = document.querySelector('.status');
const label = button?.querySelector('.label');
let timer;

if (button && address && status && label && navigator.clipboard) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    clearTimeout(timer);
    button.classList.remove('is-copied');
    status.classList.remove('is-error');
    status.textContent = '';
    try {
      await navigator.clipboard.writeText(address.textContent.trim());
    } catch {
      status.classList.add('is-error');
      status.textContent = status.dataset.failed;
      document.getSelection()?.selectAllChildren(address);
      return;
    }
    button.classList.add('is-copied');
    status.textContent = label.dataset.copied;
    timer = setTimeout(() => {
      button.classList.remove('is-copied');
      status.textContent = '';
    }, 2000);
  });
}
