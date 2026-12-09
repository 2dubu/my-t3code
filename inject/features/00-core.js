// Shared registry. Every feature registers here and returns a cleanup, so a reload
// can undo the previous version before the new one runs.
window.__myT3code = (() => {
  const cleanups = [];

  return {
    log: (...args) => console.info("[my-t3code]", ...args),

    define(name, setup) {
      try {
        const cleanup = setup();
        if (typeof cleanup === "function") cleanups.push(cleanup);
      } catch (error) {
        console.error(`[my-t3code] ${name}`, error);
      }
    },

    dispose() {
      for (const cleanup of cleanups.splice(0).reverse()) {
        try {
          cleanup();
        } catch {}
      }
    },
  };
})();

window.__myT3code.log("ready", location.href);
