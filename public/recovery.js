(() => {
  const RECOVERY_KEY = "alexis_asset_recovery";
  function recoverFromStaleAssets() {
    try {
      if (sessionStorage.getItem(RECOVERY_KEY)) return;
      sessionStorage.setItem(RECOVERY_KEY, "1");
    } catch (_) {
      return;
    }
    const tasks = [];
    if ("serviceWorker" in navigator) {
      tasks.push(
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister()))),
      );
    }
    if ("caches" in window) {
      tasks.push(
        caches
          .keys()
          .then((keys) => Promise.all(keys.map((k) => caches.delete(k)))),
      );
    }
    Promise.all(tasks).finally(() => {
      window.location.reload();
    });
  }
  window.addEventListener(
    "error",
    (ev) => {
      const target = ev.target;
      if (!target) return;
      const url = target.src || target.href || "";
      if (
        (target.tagName === "SCRIPT" || target.tagName === "LINK") &&
        url.indexOf("/assets/") !== -1
      ) {
        recoverFromStaleAssets();
      }
    },
    true,
  );
})();
