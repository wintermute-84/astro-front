/** store.3dreamlab.com serves the prerendered /store/ pages at its root; the main host redirects there. */
export const MAIN_ORIGIN = 'https://3dreamlab.com';
export const STORE_HOST = 'store.3dreamlab.com';
export const STORE_ORIGIN = `https://${STORE_HOST}`;

export type HostRoute = { redirect: string; status?: 302 } | { rewrite: string } | null;

// EdgeReady domains (2026-11-30). Primary undecided, so redirects are 302 until the site moves.
// ponytail: only worker-first paths ('/', '/fi', '/sv', '/store*') reach here; deep links to prerendered
// pages on these hosts serve the page as-is (canonical still points at 3dreamlab.com). Fine for new domains.
const EDGEREADY_SITE = new Set(['edgeready.io', 'edgeready.fi']);
export const PORTAL_HOST = 'edgeready.app';
export const PORTAL_ORIGIN = `https://${PORTAL_HOST}`;
const MAIN_APP = /^\/app(?:\/|$)/;

const STORE_ROOT = /^\/(?:(fi|sv)\/?)?$/; // '/', '/fi', '/fi/', '/sv', '/sv/'
const MAIN_STORE = /^\/(?:(fi|sv)\/)?store(?:\/|$)/;

export function hostRoute(url: URL): HostRoute {
  const { hostname, pathname, search } = url;
  if (hostname === STORE_HOST) {
    const m = pathname.match(STORE_ROOT);
    if (m) return { rewrite: m[1] ? `/${m[1]}/store/` : '/store/' };
    // Assets, API and anything with a file extension stay on this host.
    if (pathname.startsWith('/api/') || pathname.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(pathname)) return null;
    return { redirect: MAIN_ORIGIN + pathname + search };
  }
  if (EDGEREADY_SITE.has(hostname)) {
    const lang = pathname.match(STORE_ROOT)?.[1] ?? (pathname === '/' && hostname === 'edgeready.fi' ? 'fi' : '');
    return { redirect: MAIN_ORIGIN + (lang ? `/${lang}/` : pathname) + search, status: 302 };
  }
  if (hostname === PORTAL_HOST && pathname === '/') return { redirect: '/app/', status: 302 };
  if (hostname === '3dreamlab.com') {
    if (MAIN_APP.test(pathname)) return { redirect: PORTAL_ORIGIN + pathname + search };
    const m = pathname.match(MAIN_STORE);
    if (m) return { redirect: `${STORE_ORIGIN}${m[1] ? `/${m[1]}/` : '/'}${search}` };
  }
  return null;
}
