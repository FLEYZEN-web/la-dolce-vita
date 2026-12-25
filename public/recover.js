/*
 * Heals a page that was opened while a new version was being published.
 *
 * For a few seconds the server can mix two versions, so a style or a script answers 404. Those answers
 * carry the same one-year cache header as the files themselves, so a plain reload would keep failing.
 * This waits until every file of the current version answers, replaces the cached copies, and reloads once.
 * The cart, the language and the slide live in storage and in the address, so nothing is lost.
 *
 * The file has a fixed name and no imports: it has to work when nothing else on the page does.
 */
(() => {
  const KEY = 'ldv_recovered_at';
  const PAUSE = 60000;
  const TRIES = 10;
  let busy = false;

  const recently = () => {
    try {
      return Date.now() - Number(sessionStorage.getItem(KEY) || 0) < PAUSE;
    } catch {
      // Without storage there is no way to stop a loop, so do nothing.
      return true;
    }
  };
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  /** Skips the cache and overwrites what is stored there. */
  const refresh = (url) => fetch(url, { cache: 'reload' }).then((r) => r.ok, () => false);

  async function recover() {
    if (busy || recently()) return;
    busy = true;
    for (let i = 0; i < TRIES; i += 1) {
      const html = await fetch(location.pathname, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''), () => '');
      const files = new Set(Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g), (m) => m[1]));
      // Lazy parts and pictures are not in the HTML. Refresh those that failed or may have failed.
      const extra = performance
        .getEntriesByType('resource')
        .filter((e) => e.name.startsWith(location.origin) && (e.responseStatus >= 400 || /\/assets\/[^?]+\.(?:js|css)$/.test(e.name)))
        .map((e) => e.name.slice(location.origin.length))
        .filter((path) => !files.has(path));
      if (files.size) {
        const [ok] = await Promise.all([
          Promise.all(Array.from(files, refresh)).then((all) => all.every(Boolean)),
          Promise.all(Array.from(new Set(extra), refresh)),
        ]);
        if (ok) {
          sessionStorage.setItem(KEY, String(Date.now()));
          location.reload();
          return;
        }
      }
      await wait(1500);
    }
    // Offline, or the server is down. The page stays as it is and may try again later.
    busy = false;
  }

  const unstyled = () =>
    Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some((link) => {
      try {
        return !link.sheet || link.sheet.cssRules.length === 0;
      } catch {
        // Ours are same-origin and always readable. Chrome refuses access when the answer was not CSS.
        return true;
      }
    });
  const empty = () => !document.getElementById('root')?.childElementCount;

  // Vite fires this when a lazily loaded part is missing.
  addEventListener('vite:preloadError', recover);

  const check = async () => {
    if (unstyled()) return recover();
    // The app renders right after its script runs. Give a slow phone time before calling it broken.
    await wait(2000);
    if (empty()) recover();
  };
  if (document.readyState === 'complete') check();
  else addEventListener('load', check);
})();
