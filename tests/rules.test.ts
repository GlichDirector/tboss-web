// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoSendDue, cardProgress, extraTotal, invoiceTotal, isExpiredOn, mayOpenGallery, parseLatLng, rewardForStamp, splitPicks, toNaira, zipParts } from '../lib/rules.ts';

test('money: amounts typed with symbols and commas', () => {
  assert.equal(toNaira('₦150,000'), 150000);
  assert.equal(toNaira('150000.6'), 150001);
  assert.equal(toNaira('-500'), 500); // the minus sign is ignored, never negative
  assert.equal(toNaira(''), 0);
});

test('money: invoice total with quantities and discount', () => {
  const items = [{ description: 'Portrait session', qty: 1, price: 120000 }, { description: 'Extra photo', qty: 3, price: 5000 }];
  assert.equal(invoiceTotal(items, 0), 135000);
  assert.equal(invoiceTotal(items, 15000), 120000);
  assert.equal(invoiceTotal(items, 999999), 0); // a big discount never makes a negative invoice
  assert.equal(invoiceTotal([], 0), 0);
});

test('selection: first picks fill the package, later ones are extras', () => {
  assert.deepEqual(splitPicks([1, 2, 3, 4, 5, 6], 4), { pkg: [1, 2, 3, 4], extra: [5, 6] });
  assert.deepEqual(splitPicks([1, 2], 4), { pkg: [1, 2], extra: [] });
  assert.deepEqual(splitPicks([1, 2, 3], 0), { pkg: [1, 2, 3], extra: [] }); // no limit set: no extras
});

test('selection: extra fee total', () => {
  assert.equal(extraTotal('₦5,000', 3), '₦15,000');
  assert.equal(extraTotal('5000', 2), '10,000');
  assert.equal(extraTotal('₦5,000', 0), null);
  assert.equal(extraTotal('ask us', 2), null);
  assert.equal(extraTotal(null, 2), null);
});

test('selection: forgotten picks are handed in after a quiet day or the choose-by date', () => {
  const now = Date.parse('2026-12-02T10:00:00Z');
  const hour = 3600000;
  assert.equal(autoSendDue(now - 2 * hour, null, now), false);
  assert.equal(autoSendDue(now - 25 * hour, null, now), true);
  assert.equal(autoSendDue(now - 2 * hour, '2026-12-01', now), true); // choose-by date passed
  assert.equal(autoSendDue(now - 2 * hour, '2026-12-02', now), false); // still the choose-by day
});

test('galleries: who may open one', () => {
  const base = { staff: false, stage: 'selection', expired: false, listedEmail: false, keyOk: false };
  assert.equal(mayOpenGallery(base), false);
  assert.equal(mayOpenGallery({ ...base, keyOk: true }), true);
  assert.equal(mayOpenGallery({ ...base, listedEmail: true }), true);
  assert.equal(mayOpenGallery({ ...base, keyOk: true, stage: 'draft' }), false);
  assert.equal(mayOpenGallery({ ...base, keyOk: true, expired: true }), false);
  assert.equal(mayOpenGallery({ ...base, staff: true, stage: 'draft', expired: true }), true);
  assert.equal(isExpiredOn('2026-12-01', Date.parse('2026-12-02T10:00:00Z')), true);
  assert.equal(isExpiredOn('2026-12-02', Date.parse('2026-12-02T10:00:00Z')), false);
  assert.equal(isExpiredOn(null), false);
});

test('zip parts never pass the size limit and keep every photo in order', () => {
  const photos = [5, 4, 3, 9, 1, 12].map((bytes, id) => ({ id, bytes }));
  const parts = zipParts(photos, 10);
  assert.deepEqual(parts.map((p) => p.map((x) => x.id)), [[0, 1], [2], [3, 4], [5]]);
  assert.deepEqual(zipParts([], 10), []);
});

test('loyalty: progress, next reward and new rounds', () => {
  const r = ['A', '', 'C'];
  assert.deepEqual(cardProgress(0, r), { size: 3, filled: 0, round: 1, next: { reward: 'A', away: 1 } });
  assert.deepEqual(cardProgress(1, r), { size: 3, filled: 1, round: 1, next: { reward: 'C', away: 2 } }); // skips a stamp with no reward
  assert.deepEqual(cardProgress(3, r), { size: 3, filled: 3, round: 1, next: { reward: 'A', away: 1 } }); // full card stays full
  assert.deepEqual(cardProgress(4, r), { size: 3, filled: 1, round: 2, next: { reward: 'C', away: 2 } });
  assert.equal(cardProgress(2, ['', '']).next, null);
  assert.deepEqual([1, 2, 3, 4].map((n) => rewardForStamp(n, r)), ['A', null, 'C', 'A']);
});

test('loyalty: map coordinates', () => {
  assert.deepEqual(parseLatLng('7.3964, 3.9470'), { lat: 7.3964, lng: 3.947 });
  assert.deepEqual(parseLatLng('(-33.8, 151.2)'), { lat: -33.8, lng: 151.2 });
  assert.equal(parseLatLng('99, 3'), null);
  assert.equal(parseLatLng('Iwo Road'), null);
});
