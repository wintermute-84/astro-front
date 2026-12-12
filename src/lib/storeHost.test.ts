import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edgeHome, hostRoute } from './storeHost.ts';

const r = (u: string) => hostRoute(new URL(u));

test('store host serves the store pages at its root', () => {
  assert.deepEqual(r('https://store.edgeready.io/'), { rewrite: '/store/' });
  assert.deepEqual(r('https://store.edgeready.io/fi/'), { rewrite: '/fi/store/' });
  assert.deepEqual(r('https://store.edgeready.io/sv'), { rewrite: '/sv/store/' });
});

test('store host keeps assets and API, sends everything else to the main site', () => {
  assert.equal(r('https://store.edgeready.io/HEAD2.webp'), null);
  assert.equal(r('https://store.edgeready.io/_astro/x.js'), null);
  assert.equal(r('https://store.edgeready.io/api/contact'), null);
  assert.deepEqual(r('https://store.edgeready.io/about/'), { redirect: 'https://edgeready.io/about/' });
  assert.deepEqual(r('https://store.edgeready.io/store/'), { redirect: 'https://edgeready.io/store/' });
});

test('3dreamlab.com no longer serves or points at the store', () => {
  for (const p of ['/store/', '/store', '/fi/store/?a=1']) assert.deepEqual(r('https://3dreamlab.com' + p), { status: 404 }, p);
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
  assert.deepEqual(r('https://edgeready.io/store/'), { redirect: 'https://store.edgeready.io/' });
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
  assert.deepEqual(r('https://foo.3dreamlab.com/dashboard/'), nf);
  assert.equal(r('https://3dreamlab.com/apple/'), null);
  assert.equal(r('https://3dreamlab.com/api/contact'), null);
  assert.deepEqual(r('https://3dreamlab.com/privacy/'), { rewrite: '/site-privacy/' });
  assert.deepEqual(r('https://store.edgeready.io/privacy/'), { redirect: 'https://edgeready.io/privacy/' });
  assert.deepEqual(r('https://old.3dreamlab.com/store/'), { status: 404 });
  assert.equal(r('https://edgeready.io/privacy/'), null);
  assert.equal(r('https://astro-front.vlad-kupriyenko.workers.dev/dashboard/'), null);
});

test('edge landing language homes: fi on edgeready.fi, en/sv on edgeready.io', () => {
  assert.equal(edgeHome('fi'), 'https://edgeready.fi/');
  assert.equal(edgeHome('en'), 'https://edgeready.io/');
  assert.equal(edgeHome('sv'), 'https://edgeready.io/sv/');
});

test('Finnish landing on edgeready.io moves to edgeready.fi', () => {
  assert.deepEqual(r('https://edgeready.io/fi/?a=1'), { redirect: 'https://edgeready.fi/?a=1' });
  assert.deepEqual(r('https://edgeready.fi/fi/'), { rewrite: '/fi/edge/' });
});
