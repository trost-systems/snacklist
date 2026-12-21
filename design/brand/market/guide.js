const root = document.documentElement;
for (const button of document.querySelectorAll("[data-choice]")) {
  button.addEventListener("click", () => {
    root.dataset.theme = button.dataset.choice;
    document.querySelector("#character").src =
      `artwork/characters/${button.dataset.choice}.svg`;
    document.querySelectorAll("[data-choice]").forEach((item) =>
      item.setAttribute("aria-pressed", String(item === button))
    );
  });
}
for (const button of document.querySelectorAll("[data-mode-choice]")) {
  button.addEventListener("click", () => {
    root.dataset.mode = button.dataset.modeChoice;
    document.querySelectorAll("[data-mode-choice]").forEach((item) =>
      item.setAttribute("aria-pressed", String(item === button))
    );
  });
}

const status = document.querySelector("#copy-status");
let revision = 0;
function updateRoles() {
  revision++;
  status.textContent = "";
  const styles = getComputedStyle(root);
  document.querySelectorAll("[data-role]").forEach((el) => {
    el.textContent = styles.getPropertyValue(`--market-${el.dataset.role}`)
      .trim().toUpperCase();
  });
}
document.querySelectorAll("[data-choice], [data-mode-choice]").forEach(
  (button) => button.addEventListener("click", updateRoles),
);
updateRoles();
document.querySelector("#copy-action").addEventListener("click", async () => {
  const value = getComputedStyle(root).getPropertyValue("--market-action")
    .trim().toUpperCase();
  const current = ++revision;
  try {
    await navigator.clipboard.writeText(value);
    if (revision !== current) return;
    status.textContent = `Copied ${value}`;
  } catch {
    if (revision !== current) return;
    status.textContent = `Select ${value} below to copy it manually.`;
  }
});
