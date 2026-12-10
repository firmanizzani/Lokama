import assert from 'node:assert/strict';
import test from 'node:test';
import { allBatches, batchStatus, businessDate, displayDate, expiryDays, searchBatch } from '../../frontend/src/features/inventory/inventory-data.ts';

const batch = { id: 'batch-1', product_id: 'product-1', product_name: 'Roti Susu Lembut', unit: 'buah', lot_code: 'ROTI-001', available_quantity: 12, expires_on: '2026-12-10' };

test('inventory dates follow the WIB business-day boundary', () => {
  assert.equal(businessDate(new Date('2026-12-09T16:59:59Z')), '2026-12-09');
  assert.equal(businessDate(new Date('2026-12-09T17:00:00Z')), '2026-12-10');
  assert.equal(displayDate('2026-12-10'), '10 Des 2026');
});
test('today remains valid and the expiry warning includes day fourteen', () => {
  assert.equal(expiryDays('2026-12-10', '2026-12-10'), 0);
  assert.equal(batchStatus(batch, '2026-12-10').key, 'soon');
  assert.equal(batchStatus({ ...batch, expires_on: '2026-12-24' }, '2026-12-10').key, 'soon');
  assert.equal(batchStatus({ ...batch, expires_on: '2026-12-25' }, '2026-12-10').key, 'available');
});
test('expired, exhausted and undated stock stay distinct', () => {
  assert.equal(batchStatus(batch, '2026-12-11').key, 'expired');
  assert.equal(batchStatus({ ...batch, available_quantity: 0 }, '2026-12-11').key, 'empty');
  assert.equal(batchStatus({ ...batch, expires_on: null }, '2026-12-11').key, 'available');
  assert.equal(expiryDays(null, '2026-12-11'), null);
});
test('in-transit stock is distinguished from exhausted stock', () => {
  assert.equal(batchStatus({ ...batch, available_quantity: 0, transit_quantity: 12 }, '2026-12-10').key, 'transit');
});
test('search finds product names, batch codes and partners without case sensitivity', () => {
  assert.ok(searchBatch(batch, '  roti susu  '));
  assert.ok(searchBatch(batch, 'roti-001'));
  assert.ok(searchBatch({ ...batch, partner_name: 'Dapur Rina' }, 'RINA'));
  assert.equal(searchBatch(batch, 'kopi'), false);
});
test('stock positions remain distinct when a batch appears at several locations', () => {
  const rows = allBatches({ own: [batch], incoming: [], outgoing: [{ ...batch, available_quantity: 3 }] });
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(row => row.position), ['own', 'outgoing']);
  assert.equal(batch.available_quantity, 12);
});
