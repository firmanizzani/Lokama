import assert from 'node:assert/strict';
import test from 'node:test';
import { budgetTotal, canReadExpansionReport, currentAccess, threadState } from '../../frontend/src/features/expansion/business-expansion-data.ts';

test('the latest access request is selected without changing the API array', () => {
  const entries = [{ id: 'old', status: 'revoked', created_at: '2026-12-01' }, { id: 'new', status: 'requested', created_at: '2026-12-10' }];
  assert.equal(currentAccess(entries).id, 'new');
  assert.equal(entries[0].id, 'old');
  assert.equal(currentAccess([]), undefined);
});
test('report access requires a prepared report and a current grant on an open discussion', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const thread = { status: 'open', has_report: true, access: [{ status: 'approved', expires_at: '2026-12-11T12:00:00Z' }] };
  assert.equal(canReadExpansionReport(thread, now), true);
  assert.equal(canReadExpansionReport({ ...thread, status: 'closed' }, now), false);
  assert.equal(canReadExpansionReport({ ...thread, has_report: false }, now), false);
  assert.equal(canReadExpansionReport({ ...thread, access: [] }, now), false);
});
test('access expires exactly at its deadline and missing expiry never grants access', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  for (const expires_at of ['2026-12-10T12:00:00Z', '2026-12-09T12:00:00Z', null]) {
    assert.equal(canReadExpansionReport({ status: 'open', has_report: true, access: [{ status: 'approved', expires_at }] }, now), false);
  }
});
test('pending, rejected and revoked access cannot expose the report', () => {
  for (const status of ['requested', 'rejected', 'revoked']) {
    assert.equal(canReadExpansionReport({ status: 'open', has_report: true, access: [{ status, expires_at: '2099-01-01' }] }), false);
  }
});
test('waiting means a report request, and a closed discussion stays completed', () => {
  const waiting = { status: 'open', access: [{ status: 'requested' }] };
  assert.equal(threadState(waiting), 'waiting');
  assert.equal(threadState({ ...waiting, status: 'closed' }), 'closed');
  assert.equal(threadState({ status: 'open', access: [] }), 'active');
});
test('the funding amount is computed from the submitted budget lines', () => {
  assert.equal(budgetTotal([{ amount: 2500000 }, { amount: 1750000 }]), 4250000);
  assert.equal(budgetTotal([{ amount: 1200 }]), 1200);
  assert.equal(budgetTotal([]), 0);
});
