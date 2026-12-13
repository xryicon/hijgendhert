import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { build } = createRequire(import.meta.resolve('wrangler/package.json'))('esbuild');
const bundle = await build({ entryPoints: [fileURLToPath(new URL('../lib/canonical-domain.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' });
const { canonicalDomainRoute } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const enabled = { APP_ORIGIN: 'https://hijgend-hert.nl' };
const route = (url, env = enabled, method = 'GET') => canonicalDomainRoute(new Request(url, { method }), env);

test('domain redirect stays inactive until the production origin changes', () => {
  for (const env of [{}, { APP_ORIGIN: 'https://hijgendhert.xryicon.workers.dev' }]) {
    assert.equal(route('https://www.hijgend-hert.nl/events', env), null);
  }
});
test('www preserves the page and query on the canonical host, while the fallback stays available', () => {
  const response = route('https://www.hijgend-hert.nl/events?view=agenda');
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('Location'), 'https://hijgend-hert.nl/events?view=agenda');
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(route('https://hijgendhert.xryicon.workers.dev/events?view=agenda'), null);
  assert.equal(route('http://hijgend-hert.nl/').headers.get('Location'), 'https://hijgend-hert.nl/');
});
test('canonical host, previews and unexpected hosts are never redirected', () => {
  for (const origin of ['https://hijgend-hert.nl', 'https://hijgend-hert-clan.xryicon.chatgpt.site', 'https://example.com', 'http://localhost:3000', 'https://hijgend-hert.nl:8443']) {
    assert.equal(route(`${origin}/events`), null);
  }
});
test('signed webhooks and mutations are not redirected', () => {
  assert.equal(route('https://hijgendhert.xryicon.workers.dev/api/discord/interactions', enabled, 'POST'), null);
  assert.equal(route('https://www.hijgend-hert.nl/api/auth/session'), null);
  assert.equal(route('https://www.hijgend-hert.nl/api/site-access', enabled, 'POST'), null);
});
test('www sign-ins use the canonical host, stray callbacks restart without forwarding codes', () => {
  assert.equal(route('https://www.hijgend-hert.nl/api/auth/discord').headers.get('Location'), 'https://hijgend-hert.nl/api/auth/discord');
  const response = route('https://www.hijgend-hert.nl/api/auth/discord/callback?code=private-code&state=old-state');
  assert.equal(response.headers.get('Location'), 'https://hijgend-hert.nl/login');
  assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
});
test('a double-slash path cannot become an external redirect', () => {
  const response = route('https://www.hijgend-hert.nl//example.com/path');
  assert.equal(new URL(response.headers.get('Location')).origin, enabled.APP_ORIGIN);
});
