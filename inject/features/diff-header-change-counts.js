// Shows a diff file's added and removed line counts side by side in the interface font, and hides
// a count of zero. The app sets them in two fixed-width columns so they line up across files,
// which leaves a wide gap after a short count.
window.__myT3code.define("diff-header-change-counts", () => {
  const STYLE_ID = "my-t3code-diff-header-change-counts";
  const GROUP = 'diffs-container > [slot="header-metadata"] > [role="group"]';

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    ${GROUP} {
      display: inline-flex !important;
      gap: 0.35em !important;
    }
    ${GROUP} > span {
      font-family: var(--font-sans) !important;
      font-variant-numeric: tabular-nums;
    }
    ${GROUP} > [data-my-zero-count] {
      display: none;
    }
  `;
  document.head.append(style);

  // The app puts the counts on the file's element and updates the numbers in place, so zero
  // counts are marked again each time the file changes.
  const mark = (root) => {
    for (const count of root.host.querySelectorAll(':scope > [slot="header-metadata"] > [role="group"] > span')) {
      const zero = /^[+-]0$/.test(count.textContent?.trim() ?? "");
      if (zero !== count.hasAttribute("data-my-zero-count")) count.toggleAttribute("data-my-zero-count", zero);
    }
  };
  const stopDecorating = window.__myT3code.decorateDiffs(mark);

  return () => {
    stopDecorating();
    style.remove();
    document.querySelectorAll("[data-my-zero-count]").forEach((count) => count.removeAttribute("data-my-zero-count"));
  };
});
