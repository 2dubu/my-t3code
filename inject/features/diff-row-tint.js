// Deepens the tint of added and removed diff lines. A changed line
// mixes the background with the change color, keeping `--mix-light` of the background; the diff
// sets that inside its shadow root, where a theme cannot reach. Dark mode keeps the app's mix.
window.__myT3code.define("diff-row-tint", () => {
  // The diff's own value is 88%; lower keeps less background and shows more color.
  const BACKGROUND_SHARE = "82%";
  const STYLE_ID = "my-t3code-diff-row-tint";
  const CSS = `
    [data-background] :is([data-line], [data-no-newline]):is([data-line-type="change-addition"], [data-line-type="change-deletion"]) {
      --mix-light: ${BACKGROUND_SHARE};
    }
  `;

  // The diff rewrites its shadow root's styles on re-render, which can drop this one.
  function decorate(root) {
    if (root.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    root.append(style);
  }

  const stopDecorating = window.__myT3code.decorateDiffs(decorate);

  return () => {
    stopDecorating();
    for (const host of document.querySelectorAll("diffs-container")) host.shadowRoot?.getElementById(STYLE_ID)?.remove();
  };
});
