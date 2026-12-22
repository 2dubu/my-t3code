// Shared registry. Every feature registers here and returns a cleanup, so a reload
// can undo the previous version before the new one runs.
window.__myT3code = (() => {
  const cleanups = [];
  const waiting = new Map();
  // Replies are addressed to whichever copy of this file is current, so the ids of one copy must
  // not match those of the copy a reload replaced.
  const instance = Math.random().toString(36).slice(2, 8);
  let nextRequest = 0;

  const korean = () => document.documentElement.lang.startsWith("ko");

  // Diff files draw inside shadow roots, which redraw often and are reused for other files. All
  // features that add to them share one observer per file and one for the page, kept here.
  const decorators = new Set();
  const diffRoots = new Map();
  // Files added to the page and not looked at yet. Walking the page for them is kept to the first
  // look; after that the page's observer names each new one.
  const newHosts = new Set();
  let diffsScanned = false;
  const rootless = new WeakMap();

  // One observer watches the page for every feature. While a reply streams the chat changes many
  // times a second, so what happens inside the chat is told apart as it arrives and never reaches
  // the features, and the rest is handed on once per frame.
  const pageListeners = new Set();
  const QUIET_ATTRIBUTE = "data-my-quiet";
  let pageObserver = null;
  let pageFrame = 0;
  let pagePending = false;
  let chat = null;
  let chatLookedUp = false;

  /** The chat's message list, where no feature has anything to do; looked for once a frame at most. */
  function chatRoot() {
    if (chat?.isConnected) return chat;
    if (chatLookedUp) return null;
    chatLookedUp = true;
    chat = document.querySelector("[data-timeline-root]");
    return chat;
  }

  function onPageMutations(records) {
    const timeline = chatRoot();
    for (const record of records) {
      if (record.target.hasAttribute(QUIET_ATTRIBUTE)) continue;
      const outsideChat = !timeline?.contains(record.target);
      if (outsideChat) pagePending = true;
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        // A diff can appear anywhere, the chat included, and each new one needs its decorations.
        if (node.localName === "diffs-container") newHosts.add(node);
        else for (const host of node.getElementsByTagName("diffs-container")) newHosts.add(host);
        // The diff panel is looked for again only once something that could be part of it arrives.
        if (outsideChat && panelMissed() && (node.matches(PANEL_PARTS) || node.querySelector(PANEL_PARTS) !== null)) forgetMisses();
      }
    }
    if (newHosts.size > 0 || pagePending) pageFrame ||= requestAnimationFrame(flushPage);
  }

  function flushPage() {
    pageFrame = 0;
    chatLookedUp = false;
    const page = pagePending;
    pagePending = false;
    if (newHosts.size > 0) watchNewDiffs();
    if (!page) return;
    dropRemovedDiffs();
    for (const listener of [...pageListeners]) {
      try {
        listener();
      } catch (error) {
        console.error("[my-t3code] page change", error);
      }
    }
  }

  const onHashChange = () => {
    forgetMisses();
    pagePending = true;
    pageFrame ||= requestAnimationFrame(flushPage);
  };

  function watchPage() {
    if (pageObserver) return;
    pageObserver = new MutationObserver(onPageMutations);
    // The app renames its controls in place, such as the diff scope's button, which is a change too.
    pageObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-label"] });
    window.addEventListener("hashchange", onHashChange);
  }

  // The diff panel's parts, kept once found: looking them up means walking the page.
  const TREE_LABELS = ["파일 탐색기", "File explorer"];
  let knownToolbar = null;
  let knownTree = null;
  // With the panel closed every feature would look again on every change to the page, each look a
  // walk of the whole page. So a miss holds until something that could be part of the panel is
  // added, or the thread changes, and for a second at most in case the panel came some other way.
  const PANEL_PARTS = "[data-surface-subheader], aside[aria-label], .diff-render-surface, diffs-container";
  const MISS_HOLDS = 1000;
  const missedAt = { toolbar: -Infinity, tree: -Infinity };
  const missed = (part) => performance.now() - missedAt[part] < MISS_HOLDS;
  const panelMissed = () => missed("toolbar") || missed("tree");
  const forgetMisses = () => {
    missedAt.toolbar = -Infinity;
    missedAt.tree = -Infinity;
  };
  const rememberMiss = (part) => {
    missedAt[part] = performance.now();
  };

  // The thread each diff toolbar was first seen with; see `diffThreadId`.
  const toolbarThreads = new WeakMap();
  // What the repository button reads while a turn's changes in every repository show at once.
  const ALL_REPOSITORIES = ["모든 저장소", "All repositories"];

  // Menus and cards drawn by the features look like the app's own: `dropdown-glass` is the app's
  // class for a popup's background, border, and blur, and the rest repeats its menu's measures.
  const POPUP_STYLE_ID = "my-t3code-popup";
  const POPUP_CSS = `
    .my-t3code-popup {
      position: fixed;
      z-index: 2147483000;
      border-radius: var(--radius-lg, 0.5rem);
      box-shadow: 0 16px 40px -18px light-dark(rgb(0 0 0 / 55%), rgb(0 0 0 / 80%));
      color: var(--foreground);
      font: 0.875rem/1.25rem var(--font-sans);
    }
    .my-t3code-popup [role="menuitem"],
    .my-t3code-popup [data-row] {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      width: 100%;
      min-height: 1.75rem;
      padding: 0.25rem 0.5rem;
      border: 0;
      border-radius: var(--radius-sm, 0.25rem);
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: left;
      text-decoration: none;
      cursor: pointer;
    }
    .my-t3code-popup [role="menuitem"]:hover,
    .my-t3code-popup [role="menuitem"][aria-expanded="true"],
    .my-t3code-popup [data-row]:hover {
      background: var(--accent);
    }
    .my-t3code-popup hr {
      margin: 0.25rem 0;
      border: 0;
      border-top: 1px solid color-mix(in srgb, var(--foreground) 12%, transparent);
    }
  `;

  function decorateOne(decorate, root, header) {
    try {
      decorate(root, header);
    } catch (error) {
      console.error("[my-t3code] decorate", error);
    }
  }

  // One file has one header, and it comes first, so the search stops before the file's lines. It
  // is looked up once for all the decorators.
  const headerOf = (root) => root.querySelector("[data-diffs-header]");

  function decorateRoot(root) {
    const header = headerOf(root);
    for (const decorate of decorators) decorateOne(decorate, root, header);
  }

  /** Lets go of the files that left the page, which would otherwise be kept with all their lines. */
  function dropRemovedDiffs() {
    for (const [root, observer] of diffRoots) {
      if (root.host.isConnected) continue;
      observer.disconnect();
      diffRoots.delete(root);
    }
  }

  function watchDiff(host) {
    const root = host.shadowRoot;
    // A file whose inside is not made yet is looked at again on the next frames, for a while.
    if (!root) {
      const tries = (rootless.get(host) ?? 0) + 1;
      rootless.set(host, tries);
      if (tries <= 30) {
        newHosts.add(host);
        pageFrame ||= requestAnimationFrame(flushPage);
      }
      return;
    }
    if (diffRoots.has(root)) return;
    // The diff redraws its header in place and rewrites its styles, dropping what was added. The
    // app's own additions to a file, such as its line counts, sit on the host and change in place too.
    const observer = new MutationObserver(() => decorateRoot(root));
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    observer.observe(host, { childList: true, subtree: true, characterData: true });
    diffRoots.set(root, observer);
    decorateRoot(root);
  }

  function watchNewDiffs() {
    const hosts = [...newHosts];
    newHosts.clear();
    for (const host of hosts) if (host.isConnected) watchDiff(host);
  }

  // Making a formatter costs far more than using one, and a list of commits asks once per row.
  const relativeFormats = new Map();
  const relativeFormat = (language) => {
    if (!relativeFormats.has(language)) relativeFormats.set(language, new Intl.RelativeTimeFormat(language, { numeric: "always" }));
    return relativeFormats.get(language);
  };

  return {
    log: (...args) => console.info("[my-t3code]", ...args),

    /**
     * The class of the menus the features draw. The commit list works the app's own menus and
     * tells them from these by it.
     */
    MENU_CLASS: "my-t3code-menu",

    /**
     * On `body` while the commit list picks a scope in the app's menu, which is kept out of sight
     * then. The menu takes the focus for that moment, which is not the person moving it.
     */
    SILENT_MENU_ATTRIBUTE: "data-my-silent-menu",

    /**
     * Asks the launcher's injector for something only it can read, such as a thread's commits.
     * Resolves with the answer, or rejects with the injector's error.
     */
    request(type, params = {}) {
      if (typeof window.__myT3codeRequest !== "function") return Promise.reject(new Error("not started by my-t3code"));
      const id = `${instance}:${++nextRequest}`;
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        window.__myT3codeRequest(JSON.stringify({ id, type, ...params }));
      });
    },

    respond(id, reply) {
      const request = waiting.get(id);
      if (!request) return;
      waiting.delete(id);
      if (reply.ok) request.resolve(reply.value);
      else request.reject(new Error(reply.error));
    },

    /**
     * On an element whose text a feature rewrites by itself, which is then no change to the page.
     * A feature that reads something again after a change would otherwise set itself off.
     */
    QUIET_ATTRIBUTE,

    /**
     * Whether the app shows Korean right now. Features load before the app sets its language,
     * so this is asked whenever text is drawn rather than once.
     */
    korean,

    /** How long ago `iso` was, as "2일 전" or "2 days ago", in the app's language. */
    relativeTime(iso) {
      const seconds = (Date.now() - new Date(iso).getTime()) / 1000;
      // "always" keeps "2일 전" rather than words like "그저께".
      const format = relativeFormat(korean() ? "ko" : "en");
      for (const [unit, size] of [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]]) {
        // Cut off and not rounded, as the app counts: 1 hour 40 minutes is "1 hour ago" there too.
        if (Math.abs(seconds) >= size) return format.format(-Math.trunc(seconds / size), unit);
      }
      return korean() ? "방금" : "just now";
    },

    /**
     * The thread shown in this window, from the address `#/<environment>/<thread>`, which a link
     * to a quoted message follows with a `#` of its own. Null on the app's other pages: a draft is
     * no thread yet, a linked thread is on another machine, and the settings open over the thread,
     * whose diff panel stays on the page under them.
     */
    threadId() {
      const [, page, thread] = location.hash.slice(1).split(/[?#]/)[0].split("/");
      return ["draft", "linked", "projects", "settings"].includes(page) ? null : (thread ?? null);
    },

    /**
     * The thread whose diff panel is on the page. The app makes a new panel for each thread but
     * changes the address first, so for a moment the last thread's panel is still up under the next
     * one's address. Null then: the repository and the base it names are not the next thread's.
     */
    diffThreadId() {
      const threadId = this.threadId();
      const toolbar = this.diffToolbar();
      if (!threadId || !toolbar) return threadId;
      if (!toolbarThreads.has(toolbar)) toolbarThreads.set(toolbar, threadId);
      return toolbarThreads.get(toolbar) === threadId ? threadId : null;
    },

    /**
     * The repository the diff panel shows, by the name on the toolbar's repository button, which a
     * project with several repositories has. Null in a project with one.
     */
    repository() {
      for (const button of this.diffToolbar()?.querySelectorAll('[class*="@container/diff-refs"] button[aria-label]') ?? []) {
        const label = button.getAttribute("aria-label");
        const prefix = ["저장소: ", "Repository: "].find((candidate) => label.startsWith(candidate));
        if (prefix) return label.slice(prefix.length);
      }
      return null;
    },

    /** `repository()`, but null while the panel shows every repository's changes at once. */
    oneRepository() {
      const repository = this.repository();
      return ALL_REPOSITORIES.includes(repository) ? null : repository;
    },

    /** The diff panel's toolbar: the scope, the repository and branches, and the view's switches. */
    diffToolbar() {
      if (knownToolbar?.isConnected) return knownToolbar;
      if (missed("toolbar")) return null;
      knownToolbar = [...document.querySelectorAll("[data-surface-subheader]")].find((bar) => bar.className.includes("@container/diff-header")) ?? null;
      if (!knownToolbar) rememberMiss("toolbar");
      return knownToolbar;
    },

    /** The file tree beside the diff, an `aside`; the app's other file explorers are not it. */
    diffTree() {
      if (knownTree?.isConnected) return knownTree;
      if (missed("tree")) return null;
      knownTree =
        [...document.querySelectorAll("aside[aria-label]")].find(
          (aside) =>
            TREE_LABELS.includes(aside.getAttribute("aria-label")) &&
            aside.parentElement?.querySelector(":scope > * diffs-container, :scope > * .diff-render-surface") != null,
        ) ?? null;
      if (!knownTree) rememberMiss("tree");
      return knownTree;
    },

    /** The path a diff file's header shows; for a renamed file, its new path. Null until it is drawn. */
    diffFilePath: (root, header = root?.querySelector("[data-diffs-header]")) => [...(header?.querySelectorAll("[data-title] bdi") ?? [])].at(-1)?.textContent ?? null,

    /**
     * Opens a diff file as the app does for a click on its header's title. The click is marked
     * `myT3codeOpenFile`, so `diff-header-name-click-collapse` lets it through.
     */
    openDiffFile(title) {
      const click = new MouseEvent("click", { bubbles: true, cancelable: true, composed: true });
      click.myT3codeOpenFile = true;
      title.dispatchEvent(click);
    },

    /**
     * Runs `decorate(root, header)` on every diff file's shadow root, now and each time the file or
     * the app's additions on its host change, so it must be cheap when there is nothing to add.
     * `header` is the file's header, or null while it has none. Returns a function that stops it.
     */
    decorateDiffs(decorate) {
      watchPage();
      if (!diffsScanned) {
        diffsScanned = true;
        for (const host of document.getElementsByTagName("diffs-container")) watchDiff(host);
      }
      decorators.add(decorate);
      for (const root of diffRoots.keys()) decorateOne(decorate, root, headerOf(root));
      return () => decorators.delete(decorate);
    },

    /**
     * Calls `listener` at most once a frame after the page changed outside the chat's messages,
     * or the thread shown changed. Returns a function that stops it.
     */
    onPageChange(listener) {
      pageListeners.add(listener);
      watchPage();
      return () => pageListeners.delete(listener);
    },

    /** A popup that looks like the app's menus, for a feature to fill, place, and add to the page. */
    popup(className, role) {
      if (!document.getElementById(POPUP_STYLE_ID)) {
        const style = document.createElement("style");
        style.id = POPUP_STYLE_ID;
        style.textContent = POPUP_CSS;
        document.head.append(style);
      }
      const popup = document.createElement("div");
      popup.className = `dropdown-glass my-t3code-popup ${className}`;
      popup.setAttribute("role", role);
      return popup;
    },

    define(name, setup) {
      try {
        const cleanup = setup();
        if (typeof cleanup === "function") cleanups.push(cleanup);
      } catch (error) {
        console.error(`[my-t3code] ${name}`, error);
      }
    },

    dispose() {
      document.getElementById(POPUP_STYLE_ID)?.remove();
      pageObserver?.disconnect();
      pageObserver = null;
      cancelAnimationFrame(pageFrame);
      window.removeEventListener("hashchange", onHashChange);
      for (const observer of diffRoots.values()) observer.disconnect();
      diffRoots.clear();
      newHosts.clear();
      decorators.clear();
      pageListeners.clear();
      // Whatever still waits for an answer would otherwise wait for good.
      for (const request of waiting.values()) request.reject(new Error("reloaded"));
      waiting.clear();
      for (const cleanup of cleanups.splice(0).reverse()) {
        try {
          cleanup();
        } catch {}
      }
    },
  };
})();

window.__myT3code.log("ready", location.href);
