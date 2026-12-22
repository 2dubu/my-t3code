// Shows the thread's pull requests in the diff toolbar: a chip
// with the number and the state of its checks, and a card with the details on hover. Several
// pull requests, such as a stack, share one chip with their count, and its card lists them. The app
// already links pull requests to a thread and keeps their state synced; the launcher's injector
// reads that from the app's database, so nothing is asked of GitHub here. Clicking a chip, or a
// row in the card of a chip for several, opens the pull request the way the app's own links do.
window.__myT3code.define("diff-toolbar-pull-request-chip", () => {
  const core = window.__myT3code;
  const STYLE_ID = "my-t3code-diff-toolbar-pull-request-chip";
  // The app syncs a pull request's state now and then; the chips follow a change to the panel,
  // but are not read more often than this.
  const REFRESH_AFTER = 15000;

  const text = () =>
    core.korean()
      ? {
          states: { open: "열림", draft: "초안", merged: "병합됨", closed: "닫힘" },
          checksLabel: "검사",
          checks: { passing: "모든 검사 통과", failing: "검사 실패", pending: "검사 진행 중" },
          reviewLabel: "리뷰",
          reviews: { approved: "승인됨", changes_requested: "변경 요청됨", review_required: "리뷰 필요" },
          files: (count) => `파일 ${count}개`,
          count: (count) => `PR ${count}개`,
          heading: (count) => `Pull Request ${count}개`,
        }
      : {
          states: { open: "Open", draft: "Draft", merged: "Merged", closed: "Closed" },
          checksLabel: "Checks",
          checks: { passing: "All checks passed", failing: "Checks failed", pending: "Checks running" },
          reviewLabel: "Review",
          reviews: { approved: "Approved", changes_requested: "Changes requested", review_required: "Review required" },
          files: (count) => `${count} ${count === 1 ? "file" : "files"}`,
          count: (count) => `${count} PRs`,
          heading: (count) => `${count} pull requests`,
        };

  const ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="4" cy="3.5" r="1.75"/><circle cx="4" cy="12.5" r="1.75"/><circle cx="12" cy="12.5" r="1.75"/><path d="M4 5.25v5.5M12 10.75V7a2.5 2.5 0 0 0-2.5-2.5H8m1.5-1.75L7.75 4.5 9.5 6.25"/></svg>';

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    /* GitHub's state colors, readable on both light and dark backgrounds. */
    .my-t3code-pull-requests, .my-t3code-pull-request-card {
      --open: light-dark(#1a7f37, #3fb950);
      --merged: light-dark(#8250df, #a371f7);
      --closed: light-dark(#cf222e, #f85149);
      --draft: var(--muted-foreground);
      --passing: light-dark(#1a7f37, #3fb950);
      --failing: light-dark(#cf222e, #f85149);
      --pending: light-dark(#9a6700, #d29922);
    }
    /* A chip and the state of its checks beside it, as tall as the toolbar's own controls,
       whatever height the theme gives them. */
    .my-t3code-pull-requests {
      display: inline-flex;
      flex: none;
      align-self: stretch;
      gap: 2px;
      /* Stays last: the app takes the comparison target away while a commit shows, and adds it
         back at the end of the toolbar, after the chip. */
      order: 1;
    }
    .my-t3code-pull-request {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding-inline: 10px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--foreground) 6%, transparent);
      color: var(--muted-foreground);
      border: 0;
      font: 13px var(--font-sans);
      font-variant-numeric: tabular-nums;
      text-decoration: none;
      cursor: pointer;
    }
    .my-t3code-pull-request:hover {
      background: color-mix(in srgb, var(--foreground) 10%, transparent);
      color: var(--foreground);
    }
    .my-t3code-pull-request svg {
      color: var(--state);
    }
    /* The state of the checks is its own target, with its own tip: a dot in a larger hover area. */
    [data-checks] {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 22px;
      border-radius: 8px;
    }
    .my-t3code-pull-requests > [data-checks] {
      width: 28px;
    }
    .my-t3code-pull-request-card [data-checks] {
      height: 22px;
      margin-block: -2px;
    }
    [data-checks]:hover {
      background: color-mix(in srgb, var(--foreground) 10%, transparent);
    }
    [data-checks]::before {
      content: "";
      width: 7px;
      height: 7px;
      border-radius: 50%;
      corner-shape: round;
      background: var(--checks);
    }
    .my-t3code-pull-request-tip {
      position: fixed;
      z-index: 2147483001;
      max-width: 420px;
      padding: 4px 8px;
      border-radius: 6px;
      background: var(--foreground);
      color: var(--background);
      font: 12px/1.4 var(--font-sans);
      pointer-events: none;
    }
    /* The card itself is the shared popup from 00-core.js; this is only its own layout. */
    .my-t3code-pull-request-card {
      width: 340px;
      padding: 12px 14px;
    }
    .my-t3code-pull-request-card:has([data-row]) {
      padding: 0.25rem;
    }
    .my-t3code-pull-request-card [data-title] {
      font-size: 14px;
      font-weight: 500;
    }
    .my-t3code-pull-request-card [data-source],
    .my-t3code-pull-request-card [data-byline] {
      margin-top: 4px;
      color: var(--muted-foreground);
    }
    .my-t3code-pull-request-card [data-byline] {
      display: flex;
      align-items: center;
      gap: 6px;
      font-variant-numeric: tabular-nums;
    }
    .my-t3code-pull-request-card img {
      flex: none;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      corner-shape: round;
    }
    .my-t3code-pull-request-card [data-additions] { color: var(--open); }
    .my-t3code-pull-request-card [data-deletions] { color: var(--closed); }
    .my-t3code-pull-request-card hr {
      margin: 12px 0;
    }
    .my-t3code-pull-request-card [data-state] {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 9px 3px 7px;
      border-radius: 999px;
      corner-shape: round;
      background: color-mix(in srgb, var(--state) 14%, transparent);
      color: var(--state);
      font-size: 12px;
      font-weight: 500;
    }
    .my-t3code-pull-request-card [data-heading] {
      padding: 0.25rem 0.5rem;
      color: var(--muted-foreground);
      font-size: 0.75rem;
    }
    .my-t3code-pull-request-card [data-row] svg {
      flex: none;
      color: var(--state);
    }
    .my-t3code-pull-request-card [data-row] [data-number] {
      flex: none;
      color: var(--muted-foreground);
      font-variant-numeric: tabular-nums;
    }
    .my-t3code-pull-request-card [data-row] [data-row-title] {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .my-t3code-pull-request-card dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 14px;
      margin: 10px 0 0;
    }
    .my-t3code-pull-request-card dt { color: var(--muted-foreground); }
    .my-t3code-pull-request-card dd { margin: 0; }
  `;
  document.head.append(style);

  /** What the app last synced of a pull request; nothing yet for one it has only just linked. */
  const snapshotOf = ({ snapshot }) => snapshot ?? {};

  /** The state shown for a pull request: a draft is still open on GitHub. */
  const stateOf = ({ snapshot }) => (snapshot?.state === "open" && snapshot.isDraft ? "draft" : snapshot?.state ?? "open");

  let card = null;
  let hideTimer = 0;
  const hideCard = () => {
    hideTip();
    clearTimeout(hideTimer);
    card?.remove();
    card = null;
  };
  // Leaving the chip gives a moment to reach the card, whose text can then be selected.
  const hideCardSoon = () => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideCard, 180);
  };

  const element = (tag, attributes = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.append(...children);
    return node;
  };

  function showCard(chip, pullRequest) {
    hideCard();
    const labels = text();
    const snapshot = snapshotOf(pullRequest);
    const state = stateOf(pullRequest);

    const byline = element("div", { "data-byline": "" });
    if (snapshot.author?.avatarUrl) {
      const avatar = element("img", { src: snapshot.author.avatarUrl, alt: "" });
      avatar.addEventListener("error", () => avatar.remove());
      byline.append(avatar);
    }
    const facts = [snapshot.author?.login, snapshot.updatedAt && core.relativeTime(snapshot.updatedAt)].filter(Boolean);
    byline.append(facts.join(" · "));
    if (typeof snapshot.additions === "number") {
      byline.append(" · ", element("span", { "data-additions": "" }, `+${snapshot.additions}`), " ", element("span", { "data-deletions": "" }, `−${snapshot.deletions ?? 0}`));
    }
    if (typeof snapshot.changedFiles === "number") byline.append(` · ${labels.files(snapshot.changedFiles)}`);

    const details = element("dl");
    if (labels.checks[snapshot.checksState]) details.append(element("dt", {}, labels.checksLabel), element("dd", {}, labels.checks[snapshot.checksState]));
    if (labels.reviews[snapshot.reviewDecision]) details.append(element("dt", {}, labels.reviewLabel), element("dd", {}, labels.reviews[snapshot.reviewDecision]));

    const stateBadge = element("span", { "data-state": "" });
    stateBadge.innerHTML = ICON;
    stateBadge.append(labels.states[state] ?? state);

    card = core.popup("my-t3code-pull-request-card", "tooltip");
    card.style.setProperty("--state", `var(--${state})`);
    card.append(
      element("div", { "data-title": "" }, snapshot.title ?? `#${pullRequest.number}`),
      element("div", { "data-source": "" }, `${pullRequest.repository} #${pullRequest.number}`),
      byline,
      element("hr"),
      stateBadge,
    );
    if (details.childElementCount > 0) card.append(details);
    place(chip);
  }

  function place(chip) {
    card.addEventListener("mouseenter", () => clearTimeout(hideTimer));
    card.addEventListener("mouseleave", hideCardSoon);
    document.body.append(card);
    const anchor = chip.getBoundingClientRect();
    card.style.left = `${Math.max(8, Math.min(anchor.left, innerWidth - card.offsetWidth - 8))}px`;
    card.style.top = `${anchor.bottom + 6}px`;
  }

  const link = (pullRequest, attributes) => element("a", { href: pullRequest.url, target: "_blank", rel: "noopener noreferrer", ...attributes });

  // A short tip under whatever the pointer rests on: the state of the checks, or a whole title.
  let tip = null;
  let tipTimer = 0;
  const hideTip = () => {
    clearTimeout(tipTimer);
    tip?.remove();
    tip = null;
  };
  function withTip(target, label) {
    target.addEventListener("mouseenter", () => {
      hideTip();
      tipTimer = setTimeout(() => {
        if (!target.isConnected) return;
        tip = element("div", { class: "my-t3code-pull-request-tip", role: "tooltip" }, label);
        document.body.append(tip);
        const anchor = target.getBoundingClientRect();
        tip.style.left = `${Math.max(8, Math.min(anchor.left + anchor.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8))}px`;
        tip.style.top = `${anchor.bottom + 6}px`;
      }, 250);
    });
    target.addEventListener("mouseleave", hideTip);
    return target;
  }

  const checksDot = (state) => withTip(element("span", { "data-checks": "", style: `--checks: var(--${state})` }), `CI: ${text().checks[state]}`);

  /** The card of a chip that stands for several pull requests: one row each, opening that one. */
  function showList(chip, pullRequests) {
    hideCard();
    const labels = text();
    card = core.popup("my-t3code-pull-request-card", "tooltip");
    card.append(element("div", { "data-heading": "" }, labels.heading(pullRequests.length)));
    for (const pullRequest of pullRequests) {
      const snapshot = snapshotOf(pullRequest);
      const state = stateOf(pullRequest);
      const row = link(pullRequest, { "data-row": "", style: `--state: var(--${state})` });
      row.innerHTML = ICON;
      // The row cuts a long title short, so the whole of it shows in a tip.
      const title = withTip(element("span", { "data-row-title": "" }, snapshot.title ?? ""), snapshot.title ?? "");
      row.append(element("span", { "data-number": "" }, `#${pullRequest.number}`), title);
      if (labels.checks[snapshot.checksState]) row.append(checksDot(snapshot.checksState));
      row.addEventListener("click", hideCard);
      card.append(row);
    }
    place(chip);
  }

  /** One chip for several pull requests: their count, and the worst state among their checks. */
  function chipForAll(pullRequests) {
    const states = pullRequests.map(stateOf);
    const state = ["open", "draft", "closed", "merged"].find((candidate) => states.includes(candidate)) ?? "open";
    const checks = ["failing", "pending", "passing"].find((candidate) => pullRequests.some(({ snapshot }) => snapshot?.checksState === candidate));
    const chip = element("button", { type: "button", class: "my-t3code-pull-request", style: `--state: var(--${state})` });
    chip.innerHTML = ICON;
    chip.append(text().count(pullRequests.length));
    chip.addEventListener("mouseenter", () => showList(chip, pullRequests));
    chip.addEventListener("mouseleave", hideCardSoon);
    // The pointer opens the list by resting on the chip; a click, which the keyboard can make too,
    // opens it and moves to its first row. Escape or leaving the list closes it.
    chip.setAttribute("aria-haspopup", "true");
    chip.addEventListener("click", (event) => {
      showList(chip, pullRequests);
      const shownCard = card;
      shownCard.addEventListener("keydown", (key) => {
        if (key.key !== "Escape") return;
        key.stopPropagation();
        hideCard();
        chip.focus();
      });
      shownCard.addEventListener("focusout", (blur) => {
        if (card === shownCard && !shownCard.contains(blur.relatedTarget)) hideCard();
      });
      if (event.detail === 0) shownCard.querySelector("a")?.focus();
    });
    return element("span", { class: "my-t3code-pull-requests" }, chip, ...(checks ? [checksDot(checks)] : []));
  }

  function chipFor(pullRequest) {
    const snapshot = snapshotOf(pullRequest);
    const chip = link(pullRequest, { class: "my-t3code-pull-request", style: `--state: var(--${stateOf(pullRequest)})` });
    chip.innerHTML = ICON;
    chip.append(`#${pullRequest.number}`);
    chip.addEventListener("mouseenter", () => showCard(chip, pullRequest));
    chip.addEventListener("mouseleave", hideCardSoon);
    chip.addEventListener("click", hideCard);
    const checks = text().checks[snapshot.checksState] ? [checksDot(snapshot.checksState)] : [];
    return element("span", { class: "my-t3code-pull-requests" }, chip, ...checks);
  }

  // Each thread's pull requests as last read, with a number that grows when they change, so what
  // the toolbar shows is told from what it should show without comparing the pull requests.
  const known = new Map();
  let revision = 0;
  let shown = { toolbar: null, key: "", count: 0 };
  // When each thread was last read, whether or not the read worked, so that neither a slow read
  // nor a failing one is asked again on every change to the panel.
  const readAt = new Map();

  /**
   * The pull requests to show. The app keeps one the person took out of a stack as dismissed and
   * shows it nowhere. In a project with several repositories, only those of the one the panel
   * shows; the panel calls the thread's own by the project's title, which its folder need not share.
   */
  const toShow = ({ pullRequests, project }) => {
    const named = core.oneRepository();
    const names = [named, project && named === project.title ? project.folder : null].filter(Boolean).map((name) => name.toLowerCase());
    return pullRequests.filter(({ source, repository }) => source !== "stack-dismissed" && (names.length === 0 || names.includes(repository?.split("/").at(-1).toLowerCase())));
  };

  /**
   * Whether `pullRequest` was merged or closed before `base` was linked to the thread. A branch
   * name can be used again: what landed on the branch before then is no part of a stack on `base`.
   */
  function landedBefore(pullRequest, base) {
    if (pullRequest.snapshot.state === "open") return false;
    // A date that is missing or cannot be read compares as false.
    return Date.parse(pullRequest.snapshot.mergedAt ?? pullRequest.snapshot.closedAt ?? "") < Date.parse(base.linkedAt);
  }

  /**
   * Pull requests in a stack, where one's base branch is another's head branch, come in the order
   * they merge: the one on the default branch first. Separate stacks and single pull requests
   * follow one another with the open ones first, then the oldest first, by number. What is a stack
   * follows the app's own rules for telling one by its branches.
   */
  function inStackOrder(pullRequests) {
    const branchOf = ({ host, repository, snapshot }, side) => `${`${host}/${repository}`.toLowerCase()}:${snapshot[side]}`;
    const byHead = new Map();
    for (const pullRequest of pullRequests) {
      if (!pullRequest.snapshot) continue;
      const branch = branchOf(pullRequest, "headBranch");
      // Two pull requests from one branch leave it open which of them a third is on.
      byHead.set(branch, byHead.has(branch) ? null : pullRequest);
    }
    const below = (pullRequest) => {
      const base = pullRequest.snapshot && byHead.get(branchOf(pullRequest, "baseBranch"));
      return !base || base === pullRequest || landedBefore(pullRequest, base) ? undefined : base;
    };
    const byNumber = (first, second) => first.number - second.number;
    const above = new Map();
    for (const pullRequest of pullRequests) {
      const base = below(pullRequest);
      if (base) above.set(base, [...(above.get(base) ?? []), pullRequest]);
    }

    const ordered = [];
    const placed = new Set();
    const stackFrom = (pullRequest) => {
      const stack = [];
      const visit = (current) => {
        if (placed.has(current)) return;
        placed.add(current);
        stack.push(current);
        for (const next of (above.get(current) ?? []).sort(byNumber)) visit(next);
      };
      visit(pullRequest);
      return stack;
    };
    // A stack starts at a pull request whose base is none of the others'; one whose branches go in
    // a circle has no such start and is taken from its lowest number.
    const starts = pullRequests.filter((pullRequest) => !below(pullRequest)).sort(byNumber);
    const stacks = starts.map(stackFrom);
    for (const pullRequest of [...pullRequests].sort(byNumber)) if (!placed.has(pullRequest)) stacks.push(stackFrom(pullRequest));

    const finished = (stack) => stack.every((pullRequest) => ["merged", "closed"].includes(stateOf(pullRequest)));
    stacks.sort((first, second) => finished(first) - finished(second) || first[0].number - second[0].number);
    for (const stack of stacks) ordered.push(...stack);
    return ordered;
  }

  function draw(toolbar, threadId) {
    const read = known.get(threadId);
    const key = `${threadId}|${read?.revision ?? 0}|${core.oneRepository() ?? ""}`;
    // The app redraws the toolbar at times, which drops the chips; they are put back then.
    if (shown.toolbar === toolbar && shown.key === key && (toolbar.querySelector(".my-t3code-pull-requests") !== null) === shown.count > 0) return;
    const pullRequests = inStackOrder(read ? toShow(read) : []);
    shown = { toolbar, key, count: pullRequests.length };
    hideCard();
    toolbar.querySelectorAll(".my-t3code-pull-requests").forEach((chip) => chip.remove());
    if (pullRequests.length === 1) toolbar.append(chipFor(pullRequests[0]));
    else if (pullRequests.length > 1) toolbar.append(chipForAll(pullRequests));
  }

  // A change that comes too soon after the last read may be the last one for a while, so the pull
  // requests are looked at once more when they may be read again.
  let refreshTimer = 0;
  const scanAfter = (delay) => {
    refreshTimer ||= setTimeout(() => {
      refreshTimer = 0;
      scan();
    }, delay);
  };

  async function ensure(toolbar) {
    const threadId = core.threadId();
    if (!threadId) return;
    draw(toolbar, threadId);
    const left = (readAt.get(threadId) ?? -Infinity) + REFRESH_AFTER - performance.now();
    if (left > 0) return scanAfter(left);
    readAt.set(threadId, performance.now());
    try {
      const answer = await core.request("pullRequests", { threadId });
      const json = JSON.stringify(answer);
      if (known.get(threadId)?.json !== json) known.set(threadId, { ...answer, json, revision: ++revision });
      if (core.threadId() === threadId && toolbar.isConnected) draw(toolbar, threadId);
    } catch (error) {
      core.log("pull request chip:", error.message);
    }
  }

  const scan = () => {
    // The left half of the diff toolbar: the scope, the repository, and the branches.
    const toolbar = core.diffToolbar()?.querySelector('[class*="@container/diff-refs"]');
    if (toolbar) ensure(toolbar);
    else hideCard();
  };
  const stopWatching = core.onPageChange(scan);
  scan();

  return () => {
    clearTimeout(refreshTimer);
    stopWatching();
    hideCard();
    style.remove();
    document.querySelectorAll(".my-t3code-pull-requests").forEach((chip) => chip.remove());
  };
});
