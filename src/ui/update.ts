const HOUR = 3_600_000;
const RETRY = 5_000;

/** Würde Neuladen gerade eine Eingabe oder ein laufendes Eintragen abbrechen? */
function isBusy(): boolean {
  if (document.querySelector('[role="dialog"], [aria-busy="true"]')) return true;
  if ([...document.querySelectorAll<HTMLInputElement>('.quick-line input')].some((i) => i.value.trim())) return true;
  return !!document.activeElement?.matches('textarea, input:not([type="checkbox"]):not([type="radio"]):not(.quick-line input)');
}

/** Sucht beim Laden, beim Zurückkehren und stündlich nach einer neuen Version und lädt neu, sobald nichts mehr offen ist. */
export function watchForUpdates({ sw, url, scope, reload }: { sw: ServiceWorkerContainer; url: string; scope: string; reload: () => void }): () => void {
  let registration: ServiceWorkerRegistration | undefined;
  let hadVersion = !!sw.controller;
  let waiting: ReturnType<typeof setInterval> | undefined;
  let done = false;

  const check = () => { registration?.update().catch(() => {}); }; // ohne Netz: beim nächsten Mal
  const tryReload = () => {
    if (done || isBusy()) return;
    done = true;
    clearInterval(waiting);
    reload();
  };
  // Der neue Service Worker übernimmt sofort; dann läuft hier noch der alte Stand.
  const onChange = () => {
    if (!hadVersion) { hadVersion = true; return; } // erster Besuch, nichts zu erneuern
    waiting ??= setInterval(tryReload, RETRY);
    tryReload();
  };
  const onVisible = () => { if (document.visibilityState === 'visible') check(); };

  sw.addEventListener('controllerchange', onChange);
  document.addEventListener('visibilitychange', onVisible);
  const hourly = setInterval(check, HOUR);
  sw.register(url, { scope }).then((r) => { registration = r; }).catch(() => {});

  return () => {
    sw.removeEventListener('controllerchange', onChange);
    document.removeEventListener('visibilitychange', onVisible);
    clearInterval(hourly);
    clearInterval(waiting);
  };
}
