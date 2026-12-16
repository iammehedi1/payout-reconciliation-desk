import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prng } from './prng.mjs';
import { apply, candidates, expected, exportRows, isState, seed, totals, view } from './project.mjs';

test('expected deposit is gross less fee, in cents', () => {
  const state = seed();
  assert.deepEqual(state.orders.map(expected), [4825, 2880, 2880, 7735, 4825]);
});

test('suggests only exact amounts within the three-day window', () => {
  const state = seed(), batch = state.batches[0];
  assert.deepEqual(candidates(state, batch, batch.entries[0]).map(order => order.id), ['ORDER-271']); // ORDER-275 is 14 days old
  assert.deepEqual(candidates(state, batch, batch.entries[1]).map(order => order.id), ['ORDER-272', 'ORDER-273']);
  assert.throws(() => apply(state, 'confirm', { id: 'PAY-2' }), /unique candidate/);
  assert.deepEqual(candidates(state, batch, batch.entries[2]), []);
});

test('a confirmed order leaves the candidate pool, so an ambiguous line can become unique', () => {
  const state = seed();
  apply(state, 'match', { id: 'PAY-2', order: 'ORDER-273', reason: 'Remittance ref 273' });
  state.active = 'SET-101';
  assert.equal(apply(state, 'confirm', { id: 'PAY-1' }), 'PAY-1 matched to ORDER-271.');
});

test('manual decisions protect one-to-one matches and track variance', () => {
  const state = seed();
  apply(state, 'confirm', { id: 'PAY-1' });
  assert.throws(() => apply(state, 'match', { id: 'PAY-2', order: 'ORDER-271', reason: 'x' }), /already reconciled/);
  assert.throws(() => apply(state, 'match', { id: 'PAY-3', order: 'ORDER-274', reason: ' ' }), /reference/i);
  assert.throws(() => apply(state, 'confirm', { id: 'PAY-1' }), /Clear the existing match/);
  apply(state, 'match', { id: 'PAY-3', order: 'ORDER-274', reason: 'Adjustment ref' });
  assert.deepEqual(totals(state, state.batches[0]), { actual: 15305, matched: 12425, expected: 12560, open: 1 });
  assert.deepEqual(exportRows(state).rows[3], ['PAY-3', '76.00', 'ORDER-274', '77.35', -1.35, 'Matched', 'Adjustment ref']);
  apply(state, 'clear', { id: 'PAY-1' });
  assert.equal(exportRows(state).rows[1][5], 'Open');
  assert.throws(() => apply(state, 'clear', { id: 'PAY-1' }), /already unmatched/);
});

test('a batch closes only when every line is matched, then locks', () => {
  const state = seed();
  apply(state, 'confirm', { id: 'PAY-1' });
  assert.throws(() => apply(state, 'close', {}), /2 open/);
  apply(state, 'match', { id: 'PAY-2', order: 'ORDER-272', reason: 'Remittance ref 272' });
  apply(state, 'match', { id: 'PAY-3', order: 'ORDER-274', reason: 'Chargeback fee 1.35' });
  assert.equal(apply(state, 'close', {}), 'SET-101 closed with -$1.35 variance.');
  for (const [action, input] of [['clear', { id: 'PAY-1' }], ['close', {}], ['match', { id: 'PAY-1', order: 'ORDER-273', reason: 'x' }]])
    assert.throws(() => apply(state, action, input), /closed/);
  assert.deepEqual(exportRows(state).rows.at(-1), ['Batch status', 'Closed']);
  assert.match(view(state), /closed and locked/);
  apply(state, 'batch', { batch: 'SET-102' });
  apply(state, 'match', { id: 'PAY-4', order: 'ORDER-273', reason: 'Other batch stays open' });
});

test('older saved state without a closed map still works', () => {
  const state = seed(); delete state.closed;
  apply(state, 'confirm', { id: 'PAY-1' });
  assert.doesNotThrow(() => view(state));
});

test('only structurally valid saved state is accepted', () => {
  const state = seed();
  assert.equal(isState(state), true);
  const older = seed(); delete older.closed;
  assert.equal(isState(older), true);
  for (const bad of [
    null, {}, { ...seed(), active: 'SET-999' },
    { ...seed(), matches: { 'PAY-1': { order: 'ORDER-999', note: 'x' } } },
    { ...seed(), matches: { 'PAY-1': null } },
    { ...seed(), batches: [{ id: 'SET-101', date: '2026-10-04', entries: [{ id: 'PAY-1', deposit: '10' }] }] },
    { ...seed(), orders: [{ ...seed().orders[0], gross: '5000' }] },
    { ...seed(), closed: { 'SET-101': { variance: '0' } } },
  ]) assert.equal(isState(bad), false);
});

test('saved state rejects prototype-chain ids and duplicate order matches', () => {
  for (const key of ['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__']) {
    assert.equal(isState({ ...seed(), orders: [{ id: key, date: '2026-10-04', gross: 100, fee: 0 }] }), false, `order ${key}`);
    assert.equal(isState({ ...seed(), batches: [{ id: key, date: '2026-10-04', entries: [] }], active: key }), false, `batch ${key}`);
    assert.equal(isState({ ...seed(), batches: [{ id: 'SET-101', date: '2026-10-04', entries: [{ id: key, deposit: 100 }] }] }), false, `entry ${key}`);
  }
  const duplicate = seed();
  duplicate.matches = { 'PAY-1': { order: 'ORDER-271', note: 'a' }, 'PAY-2': { order: 'ORDER-271', note: 'b' } };
  assert.equal(isState(duplicate), false);
});

test('prototype-chain payout ids are not treated as matches or closed batches', () => {
  const state = seed();
  state.batches[0].entries = [{ id: 'constructor', deposit: 100 }];
  assert.doesNotThrow(() => view(state));
  assert.doesNotThrow(() => exportRows(state));
  assert.deepEqual(totals(state, state.batches[0]), { actual: 100, matched: 0, expected: 0, open: 1 });
  assert.equal(exportRows(state).rows.at(-1)[1], 'Open');

  const badBatch = { ...seed(), active: 'constructor', batches: [{ id: 'constructor', date: '2026-10-04', entries: [] }], closed: {} };
  assert.doesNotThrow(() => view(badBatch));
  assert.doesNotMatch(view(badBatch), /closed and locked/);
  assert.equal(exportRows(badBatch).rows.at(-1)[1], 'Open');

  const protoState = seed();
  protoState.batches[0].entries = [{ id: '__proto__', deposit: 100 }];
  apply(protoState, 'match', { id: '__proto__', order: 'ORDER-271', reason: 'x' });
  assert.equal(Object.getPrototypeOf(protoState.matches), Object.prototype);
  assert.equal(Object.hasOwn(protoState.matches, '__proto__'), true);
});

test('property: random sessions never match an order twice and closed batches never change', () => {
  const actions = ['confirm', 'match', 'clear', 'close', 'batch'];
  for (let run = 0; run < 300; run++) {
    const rand = prng(run + 1), state = seed(), pick = list => list[Math.floor(rand() * list.length)];
    const frozen = {};
    for (let step = 0; step < 30; step++) {
      const batch = state.batches.find(b => b.id === state.active);
      const input = { id: pick(batch.entries).id, order: pick(state.orders).id, reason: rand() < .9 ? 'ref' : '', batch: pick(state.batches).id };
      try { apply(state, pick(actions), input); } catch { /* refused actions are part of the test */ }
      const orders = Object.values(state.matches).map(m => m.order);
      assert.equal(new Set(orders).size, orders.length, `run ${run}: order matched twice`);
      for (const b of state.batches) {
        const snapshot = JSON.stringify(b.entries.map(e => state.matches[e.id] ?? null));
        if (state.closed[b.id]) { frozen[b.id] ??= snapshot; assert.equal(snapshot, frozen[b.id], `run ${run}: closed ${b.id} changed`); }
        const t = totals(state, b);
        assert.equal(t.actual, b.entries.reduce((sum, e) => sum + e.deposit, 0));
      }
    }
  }
});
