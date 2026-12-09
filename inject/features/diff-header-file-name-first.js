// Shows a diff file header as the file name followed by its folder,
// and colors the name of an added, deleted, or renamed file. A renamed file's old path clips at its end too.
// The app opens a file from the header title's text, so the text stays as is and only hides;
// the name and folder are drawn with pseudo-elements, which are not part of that text.
window.__myT3code.define("diff-header-file-name-first", () => {
  const STYLE_ID = "my-t3code-diff-header-file-name-first";
  const CSS = `
    [data-title][data-my-file-name] {
      /* The app sets right-to-left here so long paths clip at the start; name-first reads left to right. */
      direction: ltr;
      display: flex;
      min-width: 0;
      align-items: baseline;
      gap: 0.5em;
    }
    [data-title][data-my-file-name] > * {
      display: none;
    }
    /* A renamed file's old path also reads from its start, clipping at the end. */
    [data-header-content]:has(> [data-title][data-my-file-name]) > [data-prev-name] {
      direction: ltr;
      min-width: 0;
      flex: 0 1 auto;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    [data-title][data-my-file-name]::before {
      content: attr(data-my-file-name);
      flex: none;
    }
    [data-title][data-my-file-name]::after {
      content: attr(data-my-file-folder);
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 0.92em;
      opacity: 0.55;
    }
    /* Added and deleted files color their name; renamed files use blue. */
    [data-change-type="new"] [data-title][data-my-file-name]::before {
      color: var(--diffs-addition-base);
    }
    [data-change-type^="rename"] [data-title][data-my-file-name]::before {
      color: var(--diffs-modified-base);
    }
    [data-change-type="deleted"] [data-title][data-my-file-name]::before {
      color: var(--diffs-deletion-base);
    }
  `;

  function decorate(root) {
    if (!root.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = CSS;
      root.append(style);
    }

    for (const title of root.querySelectorAll("[data-diffs-header] [data-title]")) {
      const path = title.querySelector("bdi")?.textContent;
      if (!path) continue;

      const slash = path.lastIndexOf("/");
      const name = path.slice(slash + 1);
      const folder = slash > 0 ? path.slice(0, slash) : "";
      if (title.dataset.myFileName === name && title.dataset.myFileFolder === folder) continue;

      title.dataset.myFileName = name;
      title.dataset.myFileFolder = folder;
    }
  }

  const observed = new WeakSet();
  const observers = [];

  function watch(host) {
    const root = host.shadowRoot;
    if (!root || observed.has(root)) return;
    observed.add(root);
    decorate(root);

    // The diff re-renders headers in place, which drops the attributes set above.
    const observer = new MutationObserver(() => decorate(root));
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    observers.push(observer);
  }

  const scan = () => document.querySelectorAll("diffs-container").forEach(watch);
  const pageObserver = new MutationObserver(scan);
  pageObserver.observe(document.body, { childList: true, subtree: true });
  scan();

  return () => {
    pageObserver.disconnect();
    observers.forEach((observer) => observer.disconnect());
    for (const host of document.querySelectorAll("diffs-container")) {
      const root = host.shadowRoot;
      if (!root) continue;
      root.getElementById(STYLE_ID)?.remove();
      for (const title of root.querySelectorAll("[data-my-file-name]")) {
        delete title.dataset.myFileName;
        delete title.dataset.myFileFolder;
      }
    }
  };
});
