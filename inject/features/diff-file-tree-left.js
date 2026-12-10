// Moves the diff panel's file tree to the left of the diff.
// The app sizes the tree as a right-hand panel, where dragging its edge left widens it, and it
// keeps that width itself. Here the edge sits on the right, and each drag or arrow key is handed
// to the app as its own keyboard step (16px) in the mirrored direction, so the app still sizes
// and remembers the tree.
window.__myT3code.define("diff-file-tree-left", () => {
  const STYLE_ID = "my-t3code-diff-file-tree-left";
  const STEP = 16;

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    aside[data-my-tree-left] {
      order: -1;
      border-left-width: 0 !important;
      border-right: 1px solid color-mix(in srgb, var(--foreground) 12%, transparent);
    }
    /* Without this, the commit list's long subjects widen the content past the tree and cover its edge. */
    aside[data-my-tree-left] > div:not([role="separator"]) {
      min-width: 0;
    }
    aside[data-my-tree-left] > [role="separator"] {
      left: auto !important;
      right: 0;
    }
  `;
  document.head.append(style);

  /** Only the tree beside a diff; the app's other file explorers stay where they are. */
  const mark = () => {
    const aside = window.__myT3code.diffTree();
    if (aside && !aside.hasAttribute("data-my-tree-left")) aside.setAttribute("data-my-tree-left", "");
  };

  const separatorOf = (target) =>
    target instanceof Element ? target.closest('aside[data-my-tree-left] > [role="separator"]') : null;

  /** One app keyboard step; the app widens on "ArrowLeft" and narrows on "ArrowRight". */
  const step = (separator, widen) => {
    const event = new KeyboardEvent("keydown", { key: widen ? "ArrowLeft" : "ArrowRight", bubbles: true, cancelable: true });
    separator.dispatchEvent(event);
  };

  let drag = null;

  // The app's own drag would move the edge the wrong way, so the drag is taken over here.
  const onPointerDown = (event) => {
    const separator = separatorOf(event.target);
    if (!separator || event.button !== 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    drag = { separator, startX: event.clientX, startWidth: Number(separator.getAttribute("aria-valuenow")), frame: 0 };
    document.body.style.cursor = "col-resize";
  };

  // The app re-renders between steps, so at most one step is sent per frame.
  const onPointerMove = (event) => {
    if (!drag) return;
    // The release can be missed, such as outside the window; a move with no button down ends the drag.
    if (event.buttons === 0) return onPointerUp();
    event.preventDefault();
    drag.target = drag.startWidth + (event.clientX - drag.startX);
    drag.frame ||= requestAnimationFrame(function follow() {
      drag.frame = 0;
      // The app can redraw the edge as another element mid-drag, which no step would reach.
      if (!drag.separator.isConnected) return onPointerUp();
      const current = Number(drag.separator.getAttribute("aria-valuenow"));
      if (Math.abs(drag.target - current) < STEP / 2) return;
      // At the app's narrowest or widest the width stops following; after a few steps with no
      // change, no more are sent that way.
      const widen = drag.target > current;
      const unmoved = drag.tried?.width === current && drag.tried.widen === widen ? drag.tried.steps + 1 : 0;
      if (unmoved > 5) return;
      drag.tried = { width: current, widen, steps: unmoved };
      step(drag.separator, widen);
      drag.frame = requestAnimationFrame(follow);
    });
  };

  const onPointerUp = () => {
    if (!drag) return;
    cancelAnimationFrame(drag.frame);
    drag = null;
    document.body.style.cursor = "";
  };

  // Arrow keys pressed by the person are mirrored the same way; the steps sent above are not.
  const onKeyDown = (event) => {
    if (!event.isTrusted || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    const separator = separatorOf(event.target);
    if (!separator) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    step(separator, event.key === "ArrowRight");
  };

  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("pointermove", onPointerMove, true);
  window.addEventListener("pointerup", onPointerUp, true);
  window.addEventListener("pointercancel", onPointerUp, true);
  window.addEventListener("blur", onPointerUp);
  window.addEventListener("keydown", onKeyDown, true);

  const stopWatching = window.__myT3code.onPageChange(mark);
  mark();

  return () => {
    onPointerUp();
    stopWatching();
    window.removeEventListener("pointercancel", onPointerUp, true);
    window.removeEventListener("blur", onPointerUp);
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("pointermove", onPointerMove, true);
    window.removeEventListener("pointerup", onPointerUp, true);
    window.removeEventListener("keydown", onKeyDown, true);
    style.remove();
    document.querySelectorAll("[data-my-tree-left]").forEach((aside) => aside.removeAttribute("data-my-tree-left"));
  };
});
