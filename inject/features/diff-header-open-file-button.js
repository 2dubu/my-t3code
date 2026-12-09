// Adds an "Open file" button to each diff file header.
// The app opens a file when a click starts in the header title, so the button sends one there,
// marked `myT3codeOpenFile` so `diff-header-name-click-collapse` lets it through.
window.__myT3code.define("diff-header-open-file-button", () => {
  const STYLE_ID = "my-t3code-diff-header-open-file-button";
  const LABEL = document.documentElement.lang.startsWith("ko") ? "파일 열기" : "Open file";
  const ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"/></svg>';
  const CSS = `
    [data-my-open-file] {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      margin-left: 4px;
      padding: 0;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: inherit;
      opacity: 0.6;
      cursor: pointer;
    }
    [data-my-open-file]:hover {
      opacity: 1;
      background: color-mix(in srgb, currentColor 10%, transparent);
    }
  `;

  function openFile(event) {
    event.preventDefault();
    event.stopPropagation();

    const title = event.currentTarget.closest("[data-diffs-header]")?.querySelector("[data-title]");
    if (!title) return;

    const click = new MouseEvent("click", { bubbles: true, cancelable: true, composed: true });
    click.myT3codeOpenFile = true;
    title.dispatchEvent(click);
  }

  function decorate(root) {
    if (!root.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = CSS;
      root.append(style);
    }

    for (const metadata of root.querySelectorAll("[data-diffs-header] [data-metadata]")) {
      if (metadata.querySelector("[data-my-open-file]")) continue;

      const button = document.createElement("button");
      button.type = "button";
      button.title = LABEL;
      button.setAttribute("aria-label", LABEL);
      button.dataset.myOpenFile = "";
      button.innerHTML = ICON;
      button.addEventListener("click", openFile);
      metadata.append(button);
    }
  }

  const observed = new WeakSet();
  const observers = [];

  function watch(host) {
    const root = host.shadowRoot;
    if (!root || observed.has(root)) return;
    observed.add(root);
    decorate(root);

    // Headers re-render in place, which drops the button.
    const observer = new MutationObserver(() => decorate(root));
    observer.observe(root, { childList: true, subtree: true });
    observers.push(observer);
  }

  const scan = () => document.querySelectorAll("diffs-container").forEach(watch);
  const pageObserver = new MutationObserver(scan);
  pageObserver.observe(document.body, { childList: true, subtree: true });
  scan();

  return () => {
    pageObserver.disconnect();
    observers.forEach((observer) => observer.disconnect());
    for (const host of document.querySelectorAll("diffs-container")) {
      host.shadowRoot?.getElementById(STYLE_ID)?.remove();
      host.shadowRoot?.querySelectorAll("[data-my-open-file]").forEach((button) => button.remove());
    }
  };
});
