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
  assert.deepEqual(r('https://store.3dreamlab.com/privacy/'), { redirect: 'https://3dreamlab.com/privacy/' });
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

test('edgeready site domains send visitors to 3dreamlab.com (temporary)', () => {
  assert.deepEqual(r('https://edgeready.io/'), { redirect: 'https://3dreamlab.com/', status: 302 });
  assert.deepEqual(r('https://edgeready.io/sv?x=1'), { redirect: 'https://3dreamlab.com/sv/?x=1', status: 302 });
  assert.deepEqual(r('https://edgeready.fi/'), { redirect: 'https://3dreamlab.com/fi/', status: 302 });
  assert.deepEqual(r('https://edgeready.io/store/'), { redirect: 'https://3dreamlab.com/store/', status: 302 });
});

test('edgeready.app root opens the customer portal', () => {
  assert.deepEqual(r('https://edgeready.app/'), { redirect: '/app/', status: 302 });
  assert.equal(r('https://edgeready.app/app/login'), null);
  assert.equal(r('https://edgeready.app/api/x'), null);
});

test('the portal moved from 3dreamlab.com/app to edgeready.app', () => {
  assert.deepEqual(r('https://3dreamlab.com/app/login?x=1'), { redirect: 'https://edgeready.app/app/login?x=1' });
  assert.deepEqual(r('https://3dreamlab.com/app'), { redirect: 'https://edgeready.app/app' });
  assert.equal(r('https://3dreamlab.com/apple/'), null);
});
