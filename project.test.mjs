import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, candidates, expected, exportRows, seed, totals } from './project.mjs';

test('suggests only exact amounts within allowed window', () => {
  const state = seed(), batch = state.batches[0];
  assert.equal(expected(state.orders[0]), 4825);
  assert.deepEqual(candidates(state, batch, batch.entries[0]).map(order => order.id), ['ORDER-271']);
  assert.throws(() => apply(state, 'confirm', { id: 'PAY-2' }), /unique candidate/);
});
test('manual decisions protect one-to-one matches and include unresolved rows', () => {
  const state = seed();
  apply(state, 'confirm', { id: 'PAY-1' });
  assert.throws(() => apply(state, 'match', { id: 'PAY-2', order: 'ORDER-271' }), /already reconciled/);
  apply(state, 'match', { id: 'PAY-3', order: 'ORDER-274', reason: 'Adjustment ref' });
  assert.deepEqual(totals(state, state.batches[0]), { actual: 15305, matched: 12425, expected: 12560, open: 1 });
  assert.equal(exportRows(state).rows[3][4], -135);
  apply(state, 'clear', { id: 'PAY-1' });
  assert.equal(exportRows(state).rows[1][5], 'Open');
});
