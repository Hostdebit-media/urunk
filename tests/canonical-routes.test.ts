import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCanonicalRedirect } from '../worker.ts';

test('redirects migrated French and English service slugs in one hop', () => {
  assert.equal(resolveCanonicalRedirect('/agence-web-maroc'), '/services/agence-web-maroc');
  assert.equal(resolveCanonicalRedirect('/en/hotel-seo'), '/en/services/hotel-seo');
});

test('redirects retired expertise routes to canonical service pages', () => {
  assert.equal(resolveCanonicalRedirect('/expertise/creation-site-web/casablanca'), '/services/agence-web-casablanca');
  assert.equal(resolveCanonicalRedirect('/en/expertise/hotel-seo/hotels-resorts'), '/en/services/hotel-seo');
});

test('does not rewrite API or static asset paths', () => {
  assert.equal(resolveCanonicalRedirect('/api/contact'), null);
  assert.equal(resolveCanonicalRedirect('/assets/app.js'), null);
});

test('normalizes trailing slash and html suffix before redirect resolution', () => {
  assert.equal(resolveCanonicalRedirect('/en/hotel-seo/'), '/en/services/hotel-seo');
  assert.equal(resolveCanonicalRedirect('/en/hotel-seo.html'), '/en/services/hotel-seo');
});
