// Lists the branch's commits below the diff panel's file tree.
// They are the commits since the base the diff panel compares with, so the list follows the
// comparison target chosen there, as the app's own commit menu and file list do.
// The launcher's injector reads them with git; choosing one picks
// that scope in the app's own "Diff scope" menu, opened out of sight, so the app shows its diff.
// The app lists only its latest commits there, and the injector reads no more than those. One that
// is not found there all the same is said so in the log. The app's menus are out of sight for as
// long as that takes, so the search gives up soon.
window.__myT3code.define("diff-commit-list", () => {
  const core = window.__myT3code;
  const STYLE_ID = "my-t3code-diff-commit-list";
  const COLLAPSED_KEY = "my-t3code.commitListCollapsed";
  // The app's own menus; the features' menus are menus too, and are not to be worked.
  const APP_MENU = `[role="menu"]:not(.${core.MENU_CLASS})`;

  // The app's own labels, in both languages: the features load before the app sets its language.
  const APP = {
    scope: ["변경 사항 범위: ", "Diff scope: "],
    base: ["비교 대상 변경. 현재 ", "Change comparison target. Currently "],
    automatic: ["자동", "Automatic"],
    changes: ["변경 사항", "Changes"],
    uncommitted: ["커밋되지 않음", "Uncommitted"],
    commits: ["커밋", "Commits"],
    noCommits: ["이 브랜치에 커밋이 없습니다.", "No commits on this branch."],
  };
  const text = () =>
    core.korean()
      ? { title: "커밋", all: "모든 변경사항", uncommitted: "커밋되지 않은 변경사항", copied: "복사됨" }
      : { title: "Commits", all: "All changes", uncommitted: "Uncommitted changes", copied: "Copied" };

  const CHEVRON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>';

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .my-t3code-commits {
      flex: none;
      min-width: 0;
      max-height: 35%;
      overflow: auto;
      /* Mixed from the text color so the line shows on any theme's background. */
      border-top: 1px solid color-mix(in srgb, var(--foreground) 12%, transparent);
      padding: 0 6px;
      font: 13px var(--font-sans);
      /* The scrollbar shows only while the list scrolls, as macOS overlay scrollbars do. */
      scrollbar-width: thin;
      scrollbar-color: transparent transparent;
    }
    .my-t3code-commits[data-scrolling] {
      scrollbar-color: color-mix(in srgb, var(--foreground) 22%, transparent) transparent;
    }
    .my-t3code-commits button {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 2px;
      width: 100%;
      padding: 6px 8px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: default;
    }
    .my-t3code-commits button[data-scope]:last-child {
      margin-bottom: 6px;
    }
    .my-t3code-commits button[data-scope]:hover {
      background: color-mix(in srgb, var(--foreground) 6%, transparent);
    }
    .my-t3code-commits button[aria-current="true"] {
      background: color-mix(in srgb, var(--foreground) 10%, transparent);
    }
    /* The heading stays in place while the rows scroll, and is a button with its own hover. */
    .my-t3code-commits [data-heading] {
      position: sticky;
      top: 6px;
      z-index: 1;
      flex-direction: row;
      align-items: center;
      gap: 6px;
      /* The same gap above and below, whether the rows show or not. */
      margin: 6px 0;
      padding: 7px 8px;
      font-weight: 500;
      cursor: pointer;
    }
    /* Covers the rows that scroll behind the heading and the gaps around it. */
    .my-t3code-commits [data-heading]::before {
      content: "";
      position: absolute;
      inset: -6px;
      z-index: -2;
      background: var(--background);
    }
    /* The hover color sits on that cover; the heading's own background would be painted under it. */
    .my-t3code-commits [data-heading]::after {
      content: "";
      position: absolute;
      inset: 0;
      z-index: -1;
      border-radius: inherit;
    }
    .my-t3code-commits [data-heading]:hover::after {
      background: color-mix(in srgb, var(--foreground) 6%, transparent);
    }
    .my-t3code-commits [data-heading] svg {
      color: var(--muted-foreground);
      transition: transform 120ms ease;
    }
    .my-t3code-commits [data-heading] [data-count] {
      margin-left: auto;
      font-weight: 400;
      color: var(--muted-foreground);
    }
    .my-t3code-commits[data-collapsed] [data-heading] svg {
      transform: rotate(-90deg);
    }
    .my-t3code-commits[data-collapsed] [data-scope] {
      display: none;
    }
    .my-t3code-commits [data-subject] {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .my-t3code-commits [data-meta] {
      font-size: 11px;
      color: var(--muted-foreground);
      font-variant-numeric: tabular-nums;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .my-t3code-commits [data-sha-copy] {
      margin: 0 -3px;
      padding: 0 3px;
      border-radius: 4px;
      font-family: var(--font-mono);
    }
    .my-t3code-commits [data-sha-copy]:hover {
      background: color-mix(in srgb, var(--foreground) 10%, transparent);
      color: var(--foreground);
    }
    /* The app's menu still opens while a scope is chosen from this list, just out of sight. */
    body[${core.SILENT_MENU_ATTRIBUTE}] ${APP_MENU} {
      opacity: 0 !important;
      /* Unseen menus must not take the person's clicks; the clicks sent from here still arrive. */
      pointer-events: none !important;
    }
  `;
  document.head.append(style);

  // Looked up in the diff toolbar only and kept, as this runs on every change to the panel.
  let knownScopeButton = null;
  const isScopeButton = (button) => APP.scope.some((prefix) => button.getAttribute("aria-label")?.startsWith(prefix));
  const scopeButton = () => {
    if (knownScopeButton?.isConnected && isScopeButton(knownScopeButton)) return knownScopeButton;
    knownScopeButton = [...(core.diffToolbar()?.querySelectorAll("button[aria-label]") ?? [])].find(isScopeButton) ?? null;
    return knownScopeButton;
  };
  /** The scope the app names now, such as "변경 사항" or a commit's subject. */
  const currentScope = () => {
    const label = scopeButton()?.getAttribute("aria-label") ?? "";
    const prefix = APP.scope.find((candidate) => label.startsWith(candidate));
    return prefix ? label.slice(prefix.length) : "";
  };

  // The comparison target's button, which names the base the app compares the branch with.
  let knownBaseButton = null;
  const baseOfButton = (button) => {
    const label = button.getAttribute("aria-label") ?? "";
    const prefix = APP.base.find((candidate) => label.startsWith(candidate));
    return prefix ? label.slice(prefix.length).trim() : null;
  };
  /**
   * The base the app compares with now, such as `origin/main`. Null when the panel does not name
   * one: the button shows only while the scope is all changes, and reads "Automatic" until the
   * app has worked out the base it picks by itself.
   */
  const shownBase = () => {
    if (!knownBaseButton?.isConnected || baseOfButton(knownBaseButton) === null) {
      knownBaseButton = [...(core.diffToolbar()?.querySelectorAll("button[aria-label]") ?? [])].find((button) => baseOfButton(button) !== null) ?? null;
    }
    const base = knownBaseButton ? baseOfButton(knownBaseButton) : null;
    return base && !APP.automatic.includes(base) ? base : null;
  };
  // The last base named for each thread and repository. Choosing a commit takes the button away,
  // and the list must not go back to another base for as long as that commit is shown.
  const bases = new Map();
  /** The base to list the commits of `key` against; null leaves the choice to the injector. */
  const baseOf = (key) => {
    const base = shownBase();
    if (base) bases.set(key, base);
    return bases.get(key) ?? null;
  };

  let disposed = false;
  const wait = (find, timeout = 3000) =>
    new Promise((resolve, reject) => {
      const started = performance.now();
      (function poll() {
        // A reload must not leave the old copy pressing menu items.
        if (disposed) return reject(new Error("reloaded"));
        const found = find();
        if (found) return resolve(found);
        if (performance.now() - started > timeout) return reject(new Error("timed out"));
        requestAnimationFrame(poll);
      })();
    });

  // The scope menu and its "Commits" submenu are separate popups with different slots; both are menus.
  const menuItems = () => [...document.querySelectorAll(`${APP_MENU} [role^="menuitem"]`)];
  const itemNamed = (names) => menuItems().find((item) => names.includes(item.textContent.trim()));
  const press = (element) => {
    for (const type of ["pointerdown", "pointerup"]) element.dispatchEvent(new PointerEvent(type, { bubbles: true }));
    element.click();
  };

  // One choice at a time: a second one would close the menu the first has open.
  let choosing = false;
  const NOT_LISTED = Symbol("not listed");
  const LISTED_WAIT = 400;

  /** Escape only closes the menu that has focus, so it goes to every open one, innermost first. */
  function closeMenus() {
    for (const menu of [...document.querySelectorAll(APP_MENU)].reverse()) {
      menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    }
  }

  /** The commit's item in the "Commits" submenu of the open scope menu, or `NOT_LISTED`. */
  async function listedCommit(sha) {
    const trigger = await wait(() => itemNamed(APP.commits));
    trigger.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
    trigger.dispatchEvent(new PointerEvent("pointermove", { bubbles: true }));
    press(trigger);
    // The app loads its commit list when the submenu opens. Each commit's item there has the short
    // SHA right beside it. That tells the commits from the menu's other items, and from each other:
    // subjects can repeat, and can hold another commit's SHA.
    const short = sha.slice(0, 7);
    const shaBeside = (item) => item.nextElementSibling?.textContent.trim() ?? "";
    // Once the app's commits are listed, or it says that there are none, one that is not among
    // them will not come: the wait ends a moment later, so that the app's menus are not kept out of
    // sight for long. The moment is for the app to read its newer list; see `choose`.
    let listedAt = null;
    return wait(() => {
      const listed = menuItems().filter((item) => /^[0-9a-f]{7}$/.test(shaBeside(item)));
      const match = listed.find((item) => shaBeside(item) === short);
      if (match || (listed.length === 0 && !itemNamed(APP.noCommits))) return match;
      listedAt ??= performance.now();
      return performance.now() - listedAt > LISTED_WAIT ? NOT_LISTED : null;
    });
  }

  /** Picks a scope in the app's menu: "changes", "uncommitted", or a commit by its SHA. */
  async function choose(target) {
    const button = scopeButton();
    if (!button) return core.log("commit list: no diff scope button");
    if (choosing) return;
    choosing = true;
    document.body.setAttribute(core.SILENT_MENU_ATTRIBUTE, "");
    try {
      press(button);
      if (target === "changes" || target === "uncommitted") {
        press(await wait(() => itemNamed(APP[target])));
        return;
      }
      let found = await listedCommit(target);
      if (found === NOT_LISTED) {
        // The submenu shows the list it had when it opened and reads the newer one for the next
        // time, so a commit made since then is there once the menu is opened again.
        closeMenus();
        await wait(() => document.querySelector(APP_MENU) === null);
        press(button);
        found = await listedCommit(target);
      }
      if (found === NOT_LISTED) throw new Error("not among the commits the app lists");
      press(found);
    } catch (error) {
      core.log("commit list: could not choose", target, error.message);
      closeMenus();
    } finally {
      // A closing menu hands the focus back to the scope button, which then shows a focus ring
      // although the person never touched it.
      setTimeout(() => {
        choosing = false;
        document.body.removeAttribute(core.SILENT_MENU_ATTRIBUTE);
        if (document.activeElement === button) button.blur();
      }, 150);
    }
  }

  /** The short SHA in a commit row, which copies the full SHA when clicked instead of choosing the commit. */
  function shaCopy(sha) {
    const short = sha.slice(0, 7);
    const span = document.createElement("span");
    span.dataset.shaCopy = "";
    span.title = sha;
    span.textContent = short;
    let timer = 0;
    span.addEventListener("click", (event) => {
      event.stopPropagation();
      navigator.clipboard.writeText(sha);
      span.textContent = text().copied;
      clearTimeout(timer);
      timer = setTimeout(() => (span.textContent = short), 1200);
    });
    return span;
  }

  function row(subject, meta, onChoose) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.scope = "";
    const title = document.createElement("span");
    title.dataset.subject = "";
    title.textContent = subject;
    button.append(title);
    if (meta) {
      const detail = document.createElement("span");
      detail.dataset.meta = "";
      detail.append(...meta);
      button.append(detail);
    }
    button.addEventListener("click", onChoose);
    return button;
  }

  /**
   * The commit the app shows now, as the short SHA it prints beside the scope button; the button
   * itself only names the commit's subject, which can repeat.
   */
  const shownSha = () => {
    for (const element of core.diffToolbar()?.querySelectorAll("a, span") ?? []) {
      if (element.childElementCount === 0 && /^[0-9a-f]{7,40}$/.test(element.textContent.trim())) return element.textContent.trim();
    }
    return null;
  };

  // What each list was last marked for. The panel changes on every frame of a scroll, and the rows
  // need another look only when the scope the app shows has changed or the rows are new.
  const markedFor = new WeakMap();

  /** Marks the row for the scope the app shows now. */
  function markCurrent(section) {
    const scope = currentScope();
    const sha = shownSha();
    const marked = `${scope}\n${sha}`;
    if (markedFor.get(section) === marked) return;
    markedFor.set(section, marked);
    for (const button of section.querySelectorAll("[data-scope]")) {
      const current = button.dataset.sha ? sha !== null && button.dataset.sha.startsWith(sha) : sha === null && (APP[button.dataset.kind]?.includes(scope) ?? false);
      if (button.getAttribute("aria-current") !== String(current)) button.setAttribute("aria-current", String(current));
    }
  }

  // The app rebuilds the tree column on some scope changes, which drops this list. The last
  // answer and scroll position are kept per thread and repository, so the rebuilt list shows at once.
  const known = new Map();
  const scrolled = new Map();
  // A commit made while the panel is open changes the panel, so the list is read again on such a
  // change, but not more often than this.
  const REFRESH_AFTER = 5000;
  const filledAt = new WeakMap();
  // The answer each list has drawn, so the same one is not drawn again: new rows would take a
  // click that began on the old ones, and the focus with them.
  const drawn = new WeakMap();
  // The last error logged for each list, which a list that keeps failing does not log again.
  const failures = new Map();

  // The repository picked for each thread in a project with several. While the panel shows a turn
  // or a tool call it names that one's repository, all of them, or none, but the app's commit menu
  // stays with the one picked for the branch's changes, and so does this list.
  const repositories = new Map();
  const repositoryOf = (threadId) => {
    const ofBranch = shownSha() !== null || [...APP.changes, ...APP.uncommitted].includes(currentScope());
    const repository = ofBranch ? core.repository() : null;
    if (repository) repositories.set(threadId, repository);
    // Until one is known, as after a restart, the name the panel shows is all there is to go by.
    return repositories.get(threadId) ?? core.repository();
  };

  /** What the list shows: the thread, and the repository picked in a project with several. */
  const shownKey = (threadId) => `${threadId}|${repositoryOf(threadId) ?? ""}`;

  async function fill(section, threadId) {
    const key = shownKey(threadId);
    const base = baseOf(key);
    section.dataset.shown = key;
    section.dataset.base = base ?? "";
    filledAt.set(section, performance.now());
    const cached = known.get(key);
    // Rows of another repository stay until this one is read, so that the list does not jump, but
    // they are not to be clicked meanwhile.
    section.inert = !cached;
    if (cached && drawn.get(section) !== cached) render(section, cached);
    else tellTimes(section);
    let answer;
    try {
      const { commits, truncated } = await core.request("commits", { threadId, repository: repositoryOf(threadId), ...(base ? { base } : {}) });
      answer = { commits, truncated };
      failures.delete(key);
    } catch (error) {
      if (disposed) return;
      if (failures.get(key) !== error.message) core.log("commit list:", error.message);
      failures.set(key, error.message);
      if (section.dataset.shown === key && !known.has(key)) {
        section.hidden = true;
        // What it drew is drawn again before it shows, as for a repository gone back to.
        drawn.delete(section);
      }
      return;
    }
    // An answer for another repository, or for a base the panel has since left, is not this list's.
    if (section.dataset.shown !== key || section.dataset.base !== (base ?? "")) return;
    if (cached && JSON.stringify(answer) === JSON.stringify(cached)) return;
    known.set(key, answer);
    render(section, answer);
  }

  /** Says how long ago each commit was. The same rows can stay for hours, so this is told again. */
  function tellTimes(section) {
    for (const time of section.querySelectorAll("[data-time]")) {
      const told = core.relativeTime(time.dataset.time);
      if (time.textContent !== told) time.textContent = told;
    }
  }

  function render(section, answer) {
    const { commits, truncated } = answer;
    const labels = text();
    drawn.set(section, answer);
    markedFor.delete(section);
    section.hidden = false;
    section.inert = false;
    section.querySelector("[data-title]").textContent = labels.title;
    section.querySelector("[data-count]").textContent = `${commits.length}${truncated ? "+" : ""}`;
    section.querySelectorAll("[data-scope]").forEach((button) => button.remove());

    const scopeRow = (label, kind) => {
      const button = row(label, null, () => pick(section, button, kind));
      button.dataset.kind = kind;
      return button;
    };
    section.append(scopeRow(labels.all, "changes"), scopeRow(labels.uncommitted, "uncommitted"));
    for (const commit of commits) {
      const time = document.createElement("span");
      time.dataset.time = commit.time;
      time.setAttribute(core.QUIET_ATTRIBUTE, "");
      const meta = [shaCopy(commit.sha), ` · ${commit.author} · `, time];
      const button = row(commit.subject, meta, () => pick(section, button, commit.sha));
      button.dataset.sha = commit.sha;
      section.append(button);
    }
    tellTimes(section);
    markCurrent(section);
    section.scrollTop = scrolled.get(section.dataset.shown) ?? 0;
  }

  /** Choosing the scope already shown would toggle the app back to all changes, so it is skipped. */
  function pick(section, button, target) {
    if (button.getAttribute("aria-current") === "true") return;
    choose(target).then(() => {
      markCurrent(section);
      // Between two commits with the same subject the app changes only the SHA it prints, in
      // place, which the page's observer does not report; the mark is looked at once more.
      setTimeout(() => !disposed && markCurrent(section), 400);
    });
  }

  // A change that comes too soon after the last read may be the last one for a while, such as the
  // commit that ends a turn, so the list is looked at once more when it may be read again.
  let refreshTimer = 0;
  const scanAfter = (delay) => {
    refreshTimer ||= setTimeout(() => {
      refreshTimer = 0;
      scan();
    }, delay);
  };

  function ensure(aside, threadId) {
    const key = shownKey(threadId);
    let section = aside.querySelector(".my-t3code-commits");
    if (section && section.dataset.shown === key) {
      markCurrent(section);
      // A new comparison target is another list, which does not wait for the next refresh.
      const rebased = section.dataset.base !== (baseOf(key) ?? "");
      const left = filledAt.get(section) + REFRESH_AFTER - performance.now();
      if (rebased || left <= 0) fill(section, threadId);
      else scanAfter(left);
      return;
    }

    if (!section) {
      section = document.createElement("div");
      section.className = "my-t3code-commits";
      section.hidden = true;
      try {
        section.toggleAttribute("data-collapsed", localStorage.getItem(COLLAPSED_KEY) === "true");
      } catch {}
      const heading = document.createElement("button");
      heading.type = "button";
      heading.dataset.heading = "";
      heading.innerHTML = `${CHEVRON}<span data-title></span><span data-count></span>`;
      heading.addEventListener("click", () => {
        const collapsed = !section.hasAttribute("data-collapsed");
        section.toggleAttribute("data-collapsed", collapsed);
        try {
          localStorage.setItem(COLLAPSED_KEY, String(collapsed));
        } catch {}
      });
      section.append(heading);
      let scrollTimer = 0;
      section.addEventListener("scroll", () => {
        scrolled.set(section.dataset.shown, section.scrollTop);
        if (!section.hasAttribute("data-scrolling")) section.setAttribute("data-scrolling", "");
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => section.removeAttribute("data-scrolling"), 800);
      });
      const column = [...aside.children].find((child) => child.getAttribute("role") !== "separator") ?? aside;
      column.append(section);
    }
    fill(section, threadId);
  }

  const scan = () => {
    // Asked before the tree is there, so that the panel is known by its thread from the start.
    const threadId = core.diffThreadId();
    const aside = core.diffTree();
    if (threadId && aside?.querySelector("file-tree-container")) ensure(aside, threadId);
  };
  const stopWatching = core.onPageChange(scan);
  scan();

  return () => {
    disposed = true;
    clearTimeout(refreshTimer);
    stopWatching();
    style.remove();
    document.body.removeAttribute(core.SILENT_MENU_ATTRIBUTE);
    document.querySelectorAll(".my-t3code-commits").forEach((section) => section.remove());
  };
});
