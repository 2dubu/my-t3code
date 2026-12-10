// Adds a "More" menu to each diff file header: attach the file to
// the chat, copy its absolute or relative path or its name, open it, and reveal it through the
// app's own file menu.
// The menu lives in the page rather than the diff's shadow root so it can use the app's popover
// colors and is not clipped by the header.
window.__myT3code.define("diff-header-more-menu", () => {
  const STYLE_ID = "my-t3code-diff-header-more-menu";
  const { MENU_CLASS } = window.__myT3code;
  // Drawn text follows the app's language at the time it is drawn.
  const text = () => (window.__myT3code.korean()
    ? { more: "더 보기", attach: "컨텍스트로 첨부", copy: "복사", absolute: "절대 경로", relative: "상대 경로", name: "파일 이름", open: "파일 열기", reveal: "Finder에서 보기…" }
    : { more: "More", attach: "Attach to context", copy: "Copy", absolute: "Absolute path", relative: "Relative path", name: "File name", open: "Open file", reveal: "Reveal in Finder…" });
  const ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="3.5" cy="8" r="1.25"/><circle cx="8" cy="8" r="1.25"/><circle cx="12.5" cy="8" r="1.25"/></svg>';

  const CHEVRON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 3.5 4.5 4.5L6 12.5"/></svg>';
  const HEADER_CSS = `
    [data-my-more-menu] {
      order: 11;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      padding: 0;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: inherit;
      opacity: 0.6;
      cursor: pointer;
    }
    [data-my-more-menu]:hover,
    [data-my-more-menu][aria-expanded="true"] {
      opacity: 1;
      background: color-mix(in srgb, currentColor 10%, transparent);
    }
  `;
  // The menu itself is the shared popup (`popup` in `00-core.js`); this is only its own layout.
  const PAGE_CSS = `
    .${MENU_CLASS} {
      min-width: 150px;
      padding: 0.25rem;
    }
    .${MENU_CLASS} [role="menuitem"] {
      justify-content: space-between;
    }
    .${MENU_CLASS} [role="menuitem"] svg {
      flex: none;
      opacity: 0.7;
    }
  `;

  const pageStyle = document.createElement("style");
  pageStyle.id = STYLE_ID;
  pageStyle.textContent = PAGE_CSS;
  document.head.append(pageStyle);

  let openMenu = null;

  function closeMenu() {
    openMenu?.menu.remove();
    openMenu?.submenu?.remove();
    openMenu?.button.setAttribute("aria-expanded", "false");
    openMenu = null;
  }

  /** The path shown in the header; for a renamed file, its new path. */
  const pathOf = (title) => window.__myT3code.diffFilePath(title.getRootNode()) ?? "";

  function attachToChat(path) {
    const editor = document.querySelector(".composer-tiptap");
    if (!editor) return;

    // The path goes at the end, separated from earlier text, like the app's "Add to chat".
    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const needsSpace = editor.textContent.length > 0 && !/\s$/.test(editor.textContent);

    // The composer turns a pasted `[name](path)` link into a file chip; typed text stays text.
    const name = path.split("/").at(-1);
    const data = new DataTransfer();
    data.setData("text/plain", `${needsSpace ? " " : ""}[${name}](${path}) `);
    const paste = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    editor.dispatchEvent(paste);
  }

  /** Opens the app's own file menu, which knows the project's location on disk. */
  function revealThroughAppMenu(title, anchor) {
    const { left, bottom } = anchor.getBoundingClientRect();
    title.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, clientX: left, clientY: bottom, button: 2 }),
    );
  }

  function item(label, action, { submenu = false } = {}) {
    const element = document.createElement("button");
    element.type = "button";
    element.setAttribute("role", "menuitem");
    element.innerHTML = `<span></span>${submenu ? CHEVRON : ""}`;
    element.firstChild.textContent = label;
    if (action) {
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        closeMenu();
        action();
      });
    }
    return element;
  }

  function showMenu(button, title, byKeyboard) {
    closeMenu();
    const path = pathOf(title);
    const name = path.split("/").at(-1);
    // The diff redraws its header and reuses a file's element for another file while the menu is
    // open, so the title is looked up again when an item is chosen, and only this file's will do.
    const root = button.getRootNode();
    const titleNow = () => {
      const now = root.querySelector("[data-diffs-header] [data-title]");
      return now && pathOf(now) === path ? now : null;
    };
    const onTitle = (action) => () => {
      const now = titleNow();
      if (now) action(now);
    };

    const menu = window.__myT3code.popup(MENU_CLASS, "menu");

    const copy = item(text().copy, null, { submenu: true });
    copy.setAttribute("aria-haspopup", "menu");
    const openSubmenu = () => {
      if (openMenu?.submenu) return;
      const submenu = window.__myT3code.popup(MENU_CLASS, "menu");
      submenu.append(
        // The checkout's location comes from the launcher's injector, which reads it from the app.
        item(text().absolute, async () => {
          try {
            const { root } = await window.__myT3code.request("root", { threadId: window.__myT3code.threadId(), repository: window.__myT3code.repository() });
            await navigator.clipboard.writeText(`${root.replace(/\/$/, "")}/${path}`);
          } catch (error) {
            window.__myT3code.log("more menu: could not copy the absolute path:", error.message);
          }
        }),
        item(text().relative, () => navigator.clipboard.writeText(path)),
        item(text().name, () => navigator.clipboard.writeText(name)),
      );
      document.body.append(submenu);
      const rect = copy.getBoundingClientRect();
      submenu.style.top = `${rect.top - 4}px`;
      submenu.style.left = `${Math.max(8, rect.left - submenu.offsetWidth - 4)}px`;
      copy.setAttribute("aria-expanded", "true");
      openMenu.submenu = submenu;
    };
    copy.addEventListener("mouseenter", openSubmenu);
    // The pointer opens the submenu by resting on the item; the keyboard opens it by choosing it.
    copy.addEventListener("click", (event) => {
      event.stopPropagation();
      openSubmenu();
      openMenu?.submenu?.querySelector('[role="menuitem"]')?.focus();
    });
    const closeSubmenu = () => {
      openMenu?.submenu?.remove();
      if (openMenu) openMenu.submenu = null;
      copy.setAttribute("aria-expanded", "false");
    };

    const separator = document.createElement("hr");
    const others = [
      item(text().attach, () => attachToChat(path)),
      separator,
      item(text().open, onTitle((now) => window.__myT3code.openDiffFile(now))),
      item(text().reveal, onTitle((now) => revealThroughAppMenu(now, button))),
    ];
    for (const other of others) other.addEventListener?.("mouseenter", closeSubmenu);
    menu.append(others[0], copy, ...others.slice(1));

    document.body.append(menu);
    const rect = button.getBoundingClientRect();
    menu.style.top = `${rect.bottom + 4}px`;
    menu.style.left = `${Math.max(8, rect.right - menu.offsetWidth)}px`;
    button.setAttribute("aria-expanded", "true");
    openMenu = { menu, button, submenu: null, copy, closeSubmenu };
    if (byKeyboard) menu.querySelector('[role="menuitem"]')?.focus();
  }

  function onButtonClick(event) {
    event.preventDefault();
    event.stopPropagation();
    const button = event.currentTarget;
    if (openMenu?.button === button) return closeMenu();

    const title = button.closest("[data-diffs-header]")?.querySelector("[data-title]");
    // A click made with Enter or Space carries no pointer press.
    if (title) showMenu(button, title, event.detail === 0);
  }

  // Any click outside, Escape, or scrolling the diff closes the menu.
  const onPointerDown = (event) => {
    if (!openMenu) return;
    const path = event.composedPath();
    if (path.includes(openMenu.menu) || path.includes(openMenu.submenu) || path.includes(openMenu.button)) return;
    closeMenu();
  };
  // The menu's keys, as in the app's own menus: ↑ and ↓ move, → opens the submenu, ← leaves it.
  const onKeyDown = (event) => {
    if (!openMenu) return;
    if (event.key === "Escape") {
      const { button } = openMenu;
      const hadFocus = openMenu.menu.contains(document.activeElement) || openMenu.submenu?.contains(document.activeElement);
      closeMenu();
      if (hadFocus) button.focus();
      return;
    }
    const focused = document.activeElement;
    const popup = [openMenu.submenu, openMenu.menu].find((candidate) => candidate?.contains(focused));
    if (!popup) return;
    const items = [...popup.querySelectorAll('[role="menuitem"]')];
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      items[(items.indexOf(focused) + step + items.length) % items.length].focus();
    } else if (event.key === "ArrowRight" && focused === openMenu.copy) {
      focused.click();
    } else if (event.key === "ArrowLeft" && popup === openMenu.submenu) {
      openMenu.closeSubmenu();
      openMenu.copy.focus();
    } else {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  // Only scrolling the diff itself; the chat scrolls on its own while a reply streams.
  const onScroll = (event) => {
    const host = openMenu?.button.getRootNode().host;
    if (host && event.target instanceof Node && event.target.contains(host)) closeMenu();
  };
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("scroll", onScroll, true);

  function decorate(root, header) {
    if (!root.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = HEADER_CSS;
      root.append(style);
    }

    for (const metadata of header?.querySelectorAll("[data-metadata]") ?? []) {
      if (metadata.querySelector("[data-my-more-menu]")) continue;

      const button = document.createElement("button");
      button.type = "button";
      button.title = text().more;
      button.setAttribute("aria-label", text().more);
      button.setAttribute("aria-haspopup", "menu");
      button.setAttribute("aria-expanded", "false");
      button.dataset.myMoreMenu = "";
      button.innerHTML = ICON;
      button.addEventListener("click", onButtonClick);
      metadata.append(button);
    }
  }

  const stopDecorating = window.__myT3code.decorateDiffs(decorate);

  return () => {
    closeMenu();
    stopDecorating();
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("scroll", onScroll, true);
    pageStyle.remove();
    for (const host of document.querySelectorAll("diffs-container")) {
      host.shadowRoot?.getElementById(STYLE_ID)?.remove();
      host.shadowRoot?.querySelectorAll("[data-my-more-menu]").forEach((button) => button.remove());
    }
  };
});
