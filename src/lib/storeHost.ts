/** store.edgeready.io serves the prerendered /store/ pages at its root. */
export const STORE_HOST = 'store.edgeready.io';
export const STORE_ORIGIN = `https://${STORE_HOST}`;

const EDGEREADY_SITE = new Set(['edgeready.io', 'edgeready.fi']);
export const EDGE_ORIGIN = 'https://edgeready.io';
export const EDGE_FI_ORIGIN = 'https://edgeready.fi';
/** Edge landing per language: Finnish lives at the root of edgeready.fi, en/sv on edgeready.io. */
export const edgeHome = (l: string) => (l === 'fi' ? `${EDGE_FI_ORIGIN}/` : `${EDGE_ORIGIN}${l === 'en' ? '/' : `/${l}/`}`);

export type HostRoute = { redirect: string; status?: 302 } | { rewrite: string } | { status: 404 } | null;

// EdgeReady (2026-12-05): the edge product lives only on edgeready.*; 3dreamlab.com is a neutral parent
// for small-project subdomains. The edge landing page is built under /edge/ and served at the site root.
// ponytail: only worker-first paths (wrangler.json run_worker_first) reach here; deep links to other
// prerendered pages on these hosts serve the page as-is.
export const PORTAL_HOST = 'edgeready.app';
export const PORTAL_ORIGIN = `https://${PORTAL_HOST}`;
// Edge pages/APIs. On *3dreamlab.com they 404 (no redirect either: nothing there may point at edge services).
const EDGE_PATH = /^\/(?:(fi|sv)\/)?(edge|signup|demo|denied|app|dashboard|terms|privacy|store)(?:\/|$)|^\/api\/(signup|demo)(?:\/|$)/i;
const normalize = (p: string) => {
  try {
    p = decodeURIComponent(p);
  } catch {}
  return p.replace(/\/{2,}/g, '/');
};
const isMain = (h: string) => h === '3dreamlab.com' || h.endsWith('.3dreamlab.com');

const STORE_ROOT = /^\/(?:(fi|sv)\/?)?$/; // '/', '/fi', '/fi/', '/sv', '/sv/'
const MAIN_STORE = /^\/(?:(fi|sv)\/)?store(?:\/|$)/;

export function hostRoute(url: URL): HostRoute {
  const { hostname, pathname, search } = url;
  if (isMain(hostname)) {
    const p = normalize(pathname);
    if (/^\/privacy\/?$/i.test(p)) return { rewrite: '/site-privacy/' }; // 3dreamlab's own notice, not EdgeReady's
    if (EDGE_PATH.test(p)) return { status: 404 };
  }
  if (hostname === STORE_HOST) {
    const m = pathname.match(STORE_ROOT);
    if (m) return { rewrite: m[1] ? `/${m[1]}/store/` : '/store/' };
    // Assets, API and anything with a file extension stay on this host; other pages live on edgeready.io.
    if (pathname.startsWith('/api/') || pathname.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(pathname)) return null;
    return { redirect: EDGE_ORIGIN + pathname + search };
  }
  if (EDGEREADY_SITE.has(hostname)) {
    const root = pathname.match(STORE_ROOT);
    if (root) {
      const lang = root[1] ?? (pathname === '/' && hostname === 'edgeready.fi' ? 'fi' : '');
      if (lang === 'fi' && hostname === 'edgeready.io') return { redirect: EDGE_FI_ORIGIN + '/' + search };
      return { rewrite: lang ? `/${lang}/edge/` : '/edge/' };
    }
    const m = pathname.match(MAIN_STORE);
    if (m) return { redirect: `${STORE_ORIGIN}${m[1] ? `/${m[1]}/` : '/'}${search}` };
    const e = pathname.match(/^\/(?:(fi|sv)\/)?edge(?:\/|$)/);
    if (e) return { redirect: (e[1] ? `/${e[1]}/` : '/') + search };
    return null;
  }
  if (hostname === PORTAL_HOST && pathname === '/') return { redirect: '/app/', status: 302 };
  return null;
}
