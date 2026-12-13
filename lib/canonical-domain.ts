export const CANONICAL_ORIGIN = 'https://hijgend-hert.nl';
export const FALLBACK_ORIGIN = 'https://hijgendhert.xryicon.workers.dev';
const ALIASES = new Set(['hijgend-hert.nl', 'www.hijgend-hert.nl']);

/** Keep cookies and OAuth state on the bare domain when entering via www. */
export function canonicalDomainRoute(request: Request, env: { APP_ORIGIN?: string }): Response | null {
  if (env.APP_ORIGIN !== CANONICAL_ORIGIN || !['GET', 'HEAD'].includes(request.method)) return null;
  const url = new URL(request.url);
  if (!ALIASES.has(url.hostname) || url.origin === CANONICAL_ORIGIN || url.port) return null;
  // Keep signed Discord webhooks and API calls on their configured endpoints.
  // A stray OAuth callback has a host-bound state cookie; restart sign-in without
  // forwarding its authorization code to a different host.
  if (url.pathname === '/api/auth/discord/callback') {
    return new Response(null, { status: 302, headers: { Location: `${CANONICAL_ORIGIN}/login`, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } });
  }
  if (url.pathname.startsWith('/api/') && url.pathname !== '/api/auth/discord') return null;
  const destination = new URL(CANONICAL_ORIGIN);
  destination.pathname = url.pathname;
  destination.search = url.search;
  return new Response(null, { status: 302, headers: { Location: destination.href, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } });
}
