// Moves between the diff's files with ↑ and ↓: the previous or next file in the file tree beside
// the diff is picked, through the app's own tree, which expands the file and scrolls to it. The
// picked file is marked in the tree. The diff itself is left as the app draws and scrolls it.
window.__myT3code.define("diff-file-navigation", () => {
  const core = window.__myT3code;
  const TREE_STYLE_ID = "my-t3code-diff-file-navigation";

  const TREE_CSS = `
    [data-item-type="file"][data-my-current-file] {
      background-color: color-mix(in srgb, currentColor 10%, transparent);
    }
  `;

  // `current` is the path of the file picked last, by a click in the tree or by a key.
  const state = { current: null, surface: null, active: false };

  const panel = () => core.diffTree()?.parentElement ?? null;
  const tree = () => core.diffTree()?.querySelector("file-tree-container") ?? null;
  const fileItems = () => [...(tree()?.shadowRoot?.querySelectorAll('[role="treeitem"][data-item-type="file"]') ?? [])];

  /** Marks the picked file's row; the tree draws only the rows in view and reuses them. */
  function mark() {
    const root = tree()?.shadowRoot;
    if (!root) return;
    // The tree draws its rows in its own shadow root, which the page's observer does not see.
    if (observedTree !== root) {
      treeObserver.disconnect();
      treeObserver.observe(root, { childList: true, subtree: true });
      observedTree = root;
    }
    if (!root.getElementById(TREE_STYLE_ID)) {
      const treeStyle = document.createElement("style");
      treeStyle.id = TREE_STYLE_ID;
      treeStyle.textContent = TREE_CSS;
      root.append(treeStyle);
    }
    for (const item of fileItems()) {
      const current = item.dataset.itemPath === state.current;
      if (item.hasAttribute("data-my-current-file") !== current) item.toggleAttribute("data-my-current-file", current);
    }
  }

  function sync() {
    // The app builds a new surface for each diff scope, whose files differ from the last one's.
    const surface = panel()?.querySelector(".diff-render-surface") ?? null;
    if (surface !== state.surface) {
      state.surface = surface;
      state.current = null;
    }
    mark();
  }

  const onClick = (event) => {
    // The clicks sent for a key below are not the person's.
    if (!event.isTrusted) return;
    const path = event.composedPath();
    const item = path.find((node) => node instanceof Element && node.matches?.('[role="treeitem"][data-item-type="file"]'));
    if (!item || !path.includes(tree())) return;
    state.current = item.dataset.itemPath;
    mark();
  };

  // ↑ and ↓ act after the person last pointed inside the diff panel or while focus is in it, so
  // the chat and other lists keep their own keys.
  const onPointerDown = (event) => {
    // The commit list presses the app's scope menu, outside the panel, for the person.
    if (!event.isTrusted) return;
    const diffPanel = panel();
    state.active = diffPanel !== null && event.composedPath().includes(diffPanel);
  };
  // Focus that moves elsewhere, by the keyboard too, takes the keys with it.
  const onFocusIn = (event) => {
    // The commit list opens the app's scope menu out of sight, which takes the focus for a moment.
    if (!state.active || document.body.hasAttribute(core.SILENT_MENU_ATTRIBUTE)) return;
    const diffPanel = panel();
    if (diffPanel === null || !event.composedPath().includes(diffPanel)) state.active = false;
  };

  const onKeyDown = (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const diffPanel = panel();
    if (!diffPanel || !(state.active || event.composedPath().includes(diffPanel))) return;
    const target = event.composedPath()[0];
    if (target instanceof Element && target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="menu"], [role="listbox"], [role="dialog"]')) return;
    const items = fileItems();
    if (items.length === 0) return;
    const index = items.findIndex((item) => item.dataset.itemPath === state.current);
    // The tree draws only the rows in view. With the picked row scrolled out of it there is no
    // neighbor to move to, so the key is left to the tree rather than jumping to its first row.
    if (index < 0 && state.current !== null) return;
    // The tree would otherwise only move its focus and wait for Enter.
    event.preventDefault();
    event.stopImmediatePropagation();
    const next = items[Math.min(items.length - 1, Math.max(0, index + (event.key === "ArrowDown" ? 1 : -1)))];
    if (next.dataset.itemPath === state.current) return;
    state.current = next.dataset.itemPath;
    mark();
    // The app expands the file and scrolls to it when its tree row is clicked.
    next.click();
    next.scrollIntoView({ block: "nearest" });
  };

  window.addEventListener("click", onClick, true);
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("focusin", onFocusIn, true);

  let observedTree = null;
  let frame = 0;
  const treeObserver = new MutationObserver(() => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      mark();
    });
  });
  const stopWatching = core.onPageChange(sync);
  sync();

  return () => {
    cancelAnimationFrame(frame);
    treeObserver.disconnect();
    stopWatching();
    window.removeEventListener("click", onClick, true);
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("focusin", onFocusIn, true);
    tree()?.shadowRoot?.getElementById(TREE_STYLE_ID)?.remove();
    for (const item of fileItems()) item.removeAttribute("data-my-current-file");
  };
});
