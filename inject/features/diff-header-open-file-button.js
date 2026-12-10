// Adds an "Open file" button to each diff file header.
// The app opens a file when a click starts in the header title, so the button sends one there,
// marked `myT3codeOpenFile` so `diff-header-name-click-collapse` lets it through.
window.__myT3code.define("diff-header-open-file-button", () => {
  const STYLE_ID = "my-t3code-diff-header-open-file-button";
  const ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"/></svg>';
  const CSS = `
    [data-my-open-file] {
      /* Fixed after the line counts and before the more menu, whichever feature adds its button first. */
      order: 10;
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

    window.__myT3code.openDiffFile(title);
  }

  function decorate(root, header) {
    if (!root.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = CSS;
      root.append(style);
    }

    for (const metadata of header?.querySelectorAll("[data-metadata]") ?? []) {
      if (metadata.querySelector("[data-my-open-file]")) continue;

      const button = document.createElement("button");
      button.type = "button";
      const label = window.__myT3code.korean() ? "파일 열기" : "Open file";
      button.title = label;
      button.setAttribute("aria-label", label);
      button.dataset.myOpenFile = "";
      button.innerHTML = ICON;
      button.addEventListener("click", openFile);
      metadata.append(button);
    }
  }

  const stopDecorating = window.__myT3code.decorateDiffs(decorate);

  return () => {
    stopDecorating();
    for (const host of document.querySelectorAll("diffs-container")) {
      host.shadowRoot?.getElementById(STYLE_ID)?.remove();
      host.shadowRoot?.querySelectorAll("[data-my-open-file]").forEach((button) => button.remove());
    }
  };
});
