// Gives the "Files" heading above the diff panel's file tree the look of the commit list's heading
// below it: one rounded row with a hover, which folds the folders when clicked anywhere on it.
window.__myT3code.define("diff-file-tree-heading", () => {
  const STYLE_ID = "my-t3code-diff-file-tree-heading";

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    /* The "Files" heading matches the commit list's heading below it: one rounded row with a hover.
       Its fold button is stretched over the row, so a click anywhere on the row folds the folders. */
    aside[data-my-tree-heading] [data-surface-subheader] {
      position: relative;
      height: auto !important;
      min-height: 0 !important;
      margin: 6px !important;
      padding: 4px 8px !important;
      border: 0 !important;
      border-radius: 8px;
      font-size: 13px;
    }
    aside[data-my-tree-heading] [data-surface-subheader]:hover {
      background: color-mix(in srgb, var(--foreground) 6%, transparent) !important;
    }
    aside[data-my-tree-heading] [data-surface-subheader] > span:first-child {
      padding-inline: 0;
    }
    /* The button's press animation would make it the box its stretched area is measured from. */
    aside[data-my-tree-heading] [data-surface-subheader] > button {
      position: static !important;
      scale: none !important;
      will-change: auto !important;
    }
    aside[data-my-tree-heading] [data-surface-subheader] > button::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: 8px;
      cursor: pointer;
    }
  `;
  document.head.append(style);

  /** Only the tree beside a diff; the app's other file explorers keep their headings. */
  const mark = () => {
    const aside = window.__myT3code.diffTree();
    if (aside && !aside.hasAttribute("data-my-tree-heading")) aside.setAttribute("data-my-tree-heading", "");
  };
  const stopWatching = window.__myT3code.onPageChange(mark);
  mark();

  return () => {
    stopWatching();
    style.remove();
    document.querySelectorAll("[data-my-tree-heading]").forEach((aside) => aside.removeAttribute("data-my-tree-heading"));
  };
});
