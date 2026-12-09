// Makes a click on a diff file's name collapse or expand the file
// instead of opening it. The app decides by whether the click passed through the header title, so
// the click is caught first and handed to the header's own collapse button.
// A click marked `myT3codeOpenFile` (the open button) is let through to open the file.
window.__myT3code.define("diff-header-name-click-collapse", () => {
  function onClick(event) {
    if (event.myT3codeOpenFile) return;

    const path = event.composedPath();
    const title = path.find((node) => node instanceof Element && node.hasAttribute("data-title"));
    const host = path.find((node) => node instanceof Element && node.localName === "diffs-container");
    if (!title || !host || !title.closest("[data-diffs-header]")) return;

    const collapse = host.querySelector('[slot="header-prefix"] button');
    if (!collapse) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    collapse.click();
  }

  // Capturing on the window runs before the app's own capturing handler on the diff.
  window.addEventListener("click", onClick, true);
  return () => window.removeEventListener("click", onClick, true);
});
