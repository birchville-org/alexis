import { ref } from "vue";

/**
 * Erkennt neue Web-Versionen, ohne dass die Seite neu navigiert wurde
 * (z. B. installierte PWA, die aus dem Hintergrund fortgesetzt wird).
 * Vergleicht den geladenen Haupt-Bundle-Namen mit dem aktuellen index.html.
 */
export const pwaUpdateAvailable = ref(false);

const BUNDLE_PATTERN = /assets\/index-[\w-]+\.js/;
const CHECK_INTERVAL_MS = 30 * 60 * 1000;

function loadedBundle(): string | null {
  const script = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src*="assets/index-"]',
  );
  const src = script?.getAttribute("src") ?? "";
  return BUNDLE_PATTERN.exec(src)?.[0] ?? null;
}

export async function checkForPwaUpdate(): Promise<void> {
  const current = loadedBundle();
  if (!current || pwaUpdateAvailable.value || !navigator.onLine) return;
  try {
    const base = import.meta.env.BASE_URL || "./";
    const res = await fetch(`${base}index.html`, { cache: "no-cache" });
    if (!res.ok) return;
    const latest = BUNDLE_PATTERN.exec(await res.text())?.[0];
    if (latest && latest !== current) {
      pwaUpdateAvailable.value = true;
    }
  } catch {
    // offline oder Netzwerkfehler: beim nächsten Versuch erneut prüfen
  }
}

export function applyPwaUpdate(): void {
  window.location.reload();
}

export function initPwaUpdateCheck(): void {
  if ("__TAURI_INTERNALS__" in window || !loadedBundle()) return;
  const run = () => void checkForPwaUpdate();
  window.setTimeout(run, 3000);
  window.setInterval(run, CHECK_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") run();
  });
}
