import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hostRoute } from './storeHost.ts';

const r = (u: string) => hostRoute(new URL(u));

test('store host serves the store pages at its root', () => {
  assert.deepEqual(r('https://store.3dreamlab.com/'), { rewrite: '/store/' });
  assert.deepEqual(r('https://store.3dreamlab.com/fi/'), { rewrite: '/fi/store/' });
  assert.deepEqual(r('https://store.3dreamlab.com/sv'), { rewrite: '/sv/store/' });
});

test('store host keeps assets and API, sends everything else to the main site', () => {
  assert.equal(r('https://store.3dreamlab.com/HEAD2.webp'), null);
  assert.equal(r('https://store.3dreamlab.com/_astro/x.js'), null);
  assert.equal(r('https://store.3dreamlab.com/api/contact'), null);
  assert.deepEqual(r('https://store.3dreamlab.com/about/'), { redirect: 'https://3dreamlab.com/about/' });
  assert.deepEqual(r('https://store.3dreamlab.com/store/'), { redirect: 'https://3dreamlab.com/store/' });
});

test('main host /store/ redirects to the subdomain, keeping locale and query', () => {
  assert.deepEqual(r('https://3dreamlab.com/store/'), { redirect: 'https://store.3dreamlab.com/' });
  assert.deepEqual(r('https://3dreamlab.com/store'), { redirect: 'https://store.3dreamlab.com/' });
  assert.deepEqual(r('https://3dreamlab.com/fi/store/?a=1'), { redirect: 'https://store.3dreamlab.com/fi/?a=1' });
  assert.equal(r('https://3dreamlab.com/storefront/'), null);
  assert.equal(r('https://3dreamlab.com/'), null);
  assert.equal(r('https://astro-front.vlad-kupriyenko.workers.dev/store/'), null);
});

test('edgeready site domains serve the edge landing page at their root', () => {
  assert.deepEqual(r('https://edgeready.io/'), { rewrite: '/edge/' });
  assert.deepEqual(r('https://edgeready.io/sv'), { rewrite: '/sv/edge/' });
  assert.deepEqual(r('https://edgeready.fi/'), { rewrite: '/fi/edge/' });
  assert.deepEqual(r('https://edgeready.io/edge/?x=1'), { redirect: '/?x=1' });
  assert.deepEqual(r('https://edgeready.io/fi/edge/'), { redirect: '/fi/' });
  assert.deepEqual(r('https://edgeready.io/store/'), { redirect: 'https://store.3dreamlab.com/' });
  assert.equal(r('https://edgeready.io/signup/'), null);
  assert.equal(r('https://edgeready.io/api/signup'), null);
});

test('edgeready.app root opens the customer portal', () => {
  assert.deepEqual(r('https://edgeready.app/'), { redirect: '/app/', status: 302 });
  assert.equal(r('https://edgeready.app/app/login'), null);
  assert.equal(r('https://edgeready.app/dashboard/'), null);
  assert.equal(r('https://edgeready.app/api/x'), null);
});

test('3dreamlab.com and its subdomains 404 every edge path, without redirecting', () => {
  const nf = { status: 404 };
  for (const p of ['/edge/', '/fi/edge/', '/signup/', '/signup', '/demo/', '/denied/', '/terms/', '/app', '/app/login?x=1',
    '/dashboard', '/dashboard/tenants/x', '/api/signup', '/api/demo', '/%64emo/', '//signup/', '/Dashboard/', '/fi/privacy/'])
    assert.deepEqual(r('https://3dreamlab.com' + p), nf, p);
  assert.deepEqual(r('https://store.3dreamlab.com/api/signup'), nf);
  assert.deepEqual(r('https://store.3dreamlab.com/app/'), nf);
  assert.deepEqual(r('https://foo.3dreamlab.com/dashboard/'), nf);
  assert.equal(r('https://3dreamlab.com/apple/'), null);
  assert.equal(r('https://3dreamlab.com/api/contact'), null);
  assert.deepEqual(r('https://3dreamlab.com/privacy/'), { rewrite: '/site-privacy/' });
  assert.deepEqual(r('https://store.3dreamlab.com/privacy'), { rewrite: '/site-privacy/' });
  assert.equal(r('https://edgeready.io/privacy/'), null);
  assert.equal(r('https://astro-front.vlad-kupriyenko.workers.dev/dashboard/'), null);
});
