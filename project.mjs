import { badge, button, cell, field, form, get, money, requiredText, requireThat, select, summary, table } from './ui.mjs';

export const slug = 'payout-reconciliation-desk';
export function seed() {
  return { active: 'SET-101', orders: [
    { id: 'ORDER-271', date: '2026-10-02', gross: 5000, fee: 175 },
    { id: 'ORDER-272', date: '2026-10-02', gross: 3000, fee: 120 },
    { id: 'ORDER-273', date: '2026-10-03', gross: 3000, fee: 120 },
    { id: 'ORDER-274', date: '2026-10-04', gross: 8000, fee: 265 },
    { id: 'ORDER-275', date: '2026-09-20', gross: 5000, fee: 175 },
  ], batches: [
    { id: 'SET-101', date: '2026-10-04', entries: [
      { id: 'PAY-1', deposit: 4825 }, { id: 'PAY-2', deposit: 2880 }, { id: 'PAY-3', deposit: 7600 },
    ] },
    { id: 'SET-102', date: '2026-10-05', entries: [{ id: 'PAY-4', deposit: 7735 }] },
  ], matches: {}, closed: {} };
}
export const expected = order => order.gross - order.fee;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const reserved = key => Object.hasOwn(Object.prototype, key);
const own = (object, key) => object != null && Object.hasOwn(object, key) ? object[key] : undefined;
const put = (object, key, value) => Object.defineProperty(object, key, { value, writable: true, enumerable: true, configurable: true });
export function isState(value) {
  if (!isRecord(value) || !Array.isArray(value.orders) || !Array.isArray(value.batches) || !isRecord(value.matches)) return false;
  if (value.closed !== undefined && !isRecord(value.closed)) return false;
  const orderIds = new Set();
  for (const order of value.orders) {
    if (!isRecord(order) || typeof order.id !== 'string' || reserved(order.id) || orderIds.has(order.id) ||
      typeof order.date !== 'string' || !Number.isSafeInteger(order.gross) || !Number.isSafeInteger(order.fee)) return false;
    orderIds.add(order.id);
  }
  const batchIds = new Set(), entryIds = new Set();
  for (const batch of value.batches) {
    if (!isRecord(batch) || typeof batch.id !== 'string' || reserved(batch.id) || batchIds.has(batch.id) ||
      typeof batch.date !== 'string' || !Array.isArray(batch.entries)) return false;
    batchIds.add(batch.id);
    for (const entry of batch.entries) {
      if (!isRecord(entry) || typeof entry.id !== 'string' || reserved(entry.id) || entryIds.has(entry.id) || !Number.isSafeInteger(entry.deposit)) return false;
      entryIds.add(entry.id);
    }
  }
  if (!batchIds.has(value.active)) return false;
  const matchedOrders = new Set();
  for (const [entryId, match] of Object.entries(value.matches)) {
    if (reserved(entryId) || !entryIds.has(entryId) || !isRecord(match) || typeof match.order !== 'string' ||
      !orderIds.has(match.order) || matchedOrders.has(match.order) || typeof match.note !== 'string') return false;
    matchedOrders.add(match.order);
  }
  if (value.closed !== undefined) {
    for (const [batchId, closed] of Object.entries(value.closed)) {
      if (reserved(batchId) || !batchIds.has(batchId) || !isRecord(closed) || !Number.isSafeInteger(closed.variance)) return false;
    }
  }
  return true;
}
const taken = state => new Set(Object.values(state.matches).map(match => match.order));
export function candidates(state, batch, entry) {
  const assigned = taken(state);
  return state.orders.filter(order => {
    const days = (Date.parse(batch.date) - Date.parse(order.date)) / 86400000;
    return !assigned.has(order.id) && days >= 0 && days <= 3 && entry.deposit === expected(order);
  });
}
export function apply(state, action, input) {
  if (action === 'batch') {
    state.active = get(state.batches, input.batch, 'batch').id;
    return `Showing ${state.active}.`;
  }
  const batch = get(state.batches, state.active, 'batch');
  state.closed ??= {};
  requireThat(!own(state.closed, batch.id), `${batch.id} is closed; its matches can no longer change.`);
  if (action === 'close') {
    const report = totals(state, batch);
    requireThat(report.open === 0, `Match every payout line before closing (${report.open} open).`);
    put(state.closed, batch.id, { variance: report.matched - report.expected });
    return `${batch.id} closed with ${money(report.matched - report.expected)} variance.`;
  }
  const entry = get(batch.entries, input.id, 'settlement line');
  if (action === 'clear') {
    requireThat(own(state.matches, entry.id), 'This line is already unmatched.');
    delete state.matches[entry.id];
    return `${entry.id} is open for reconciliation.`;
  }
  requireThat(!own(state.matches, entry.id), 'Clear the existing match first.');
  let order, note;
  if (action === 'confirm') {
    const suggested = candidates(state, batch, entry);
    requireThat(suggested.length === 1, 'Select an order manually when no unique candidate exists.');
    [order] = suggested;
    note = 'Exact deposit, within three days';
  } else {
    requireThat(action === 'match', 'Choose an available action.');
    order = get(state.orders, input.order, 'order');
    requireThat(!taken(state).has(order.id), 'That order is already reconciled.');
    note = requiredText(input.reason, 'Manual match reference', 100);
  }
  put(state.matches, entry.id, { order: order.id, note });
  return `${entry.id} matched to ${order.id}.`;
}
export function totals(state, batch) {
  return batch.entries.reduce((result, entry) => {
    result.actual += entry.deposit;
    const match = own(state.matches, entry.id);
    if (match) {
      result.expected += expected(get(state.orders, match.order));
      result.matched += entry.deposit;
    } else result.open += 1;
    return result;
  }, { actual: 0, matched: 0, expected: 0, open: 0 });
}
export function view(state) {
  const batch=get(state.batches,state.active);
  const report=totals(state,batch);
  const assigned=taken(state);
  const difference=report.matched-report.expected;
  const closed=own(state.closed,batch.id);
  const outcome=closed ? 'Closed' : report.open ? `${report.open} open ${report.open===1?'line':'lines'}` : difference ? 'Review variance' : 'Balanced';
  return `<header class="ledger-heading"><div><h1>Settlement worksheet</h1><p>Pair each payout with the order it settles.</p></div>
      ${form('batch',[select('batch','Settlement batch',state.batches.map(b=>[b.id,`${b.id} · ${b.date}`]),batch.id)],'Show batch')}</header>
      <div class="control-total"><div><span>${cell(batch.id)} · ${cell(batch.date)}</span><strong>${cell(outcome)}</strong></div>
      <dl><div><dt>Payout</dt><dd>${money(report.actual)}</dd></div><div><dt>Matched deposits</dt><dd>${money(report.matched)}</dd></div>
      <div><dt>Matched variance</dt><dd class="${difference?'has-variance':''}">${money(difference)}</dd></div></dl></div>
      <section class="match-sheet" aria-labelledby="pairs-title"><header><div><h2 id="pairs-title">Payout-to-order matches</h2>
        <p>Suggestions require the exact expected deposit within three days of sale.${closed?' This batch is closed and locked.':' Close the batch once every line is matched.'}</p></div>
        <div class="toolbar">${!closed&&!report.open?button('close','Close batch',batch.id,'primary'):''}${button('export','Download batch CSV')}</div></header>
      ${table(['Payout reference','Actual deposit','Ledger counterpart','Difference','Decision'],batch.entries.map(entry=>{
        const match=own(state.matches,entry.id), possible=candidates(state,batch,entry);
        const order=match?get(state.orders,match.order):possible.length===1?possible[0]:null;
        return [cell(entry.id),`<b>${money(entry.deposit)}</b>`,
          match?`<strong>${cell(order.id)}</strong><small>Expected ${money(expected(order))}</small><small>${cell(match.note)}</small>`
            :order?`<strong>Suggested: ${cell(order.id)}</strong><small>Expected ${money(expected(order))}</small>`
            :badge(possible.length?'Ambiguous':'Unmatched'),
          match?`<strong class="${entry.deposit!==expected(order)?'has-variance':''}">${money(entry.deposit-expected(order))}</strong>`:'Pending',
          closed?'Locked':match?button('clear','Clear match',entry.id):(order?button('confirm','Confirm suggestion',entry.id,'primary'):'')+
            form('match',[select('order','Manual order',state.orders.filter(row=>!assigned.has(row.id)).map(row=>[row.id,`${row.id} · ${money(expected(row))}`])),
              field('reason','Match reference')],'Record match',entry.id),
        ];
      }))}</section>
      <section class="ledger-records"><h2>Underlying order ledger</h2><p>Expected deposit is gross sales less the processor fee.</p>
        ${table(['Order','Sale date','Gross','Fee','Net expected','State'],state.orders.map(order=>[
        cell(order.id),cell(order.date),money(order.gross),money(order.fee),money(expected(order)),badge(assigned.has(order.id)?'Reconciled':'Available'),
      ]))}</section>`;
}

export function exportRows(state) {
  const batch = get(state.batches, state.active);
  const usd = value => value === '' ? '' : (value / 100).toFixed(2);
  return { name: batch.id, rows: [['Payout', 'Actual (USD)', 'Order', 'Expected (USD)', 'Difference (USD)', 'Status', 'Reference'],
    ...batch.entries.map(entry => {
      const match = own(state.matches, entry.id);
      const amount = match ? expected(get(state.orders, match.order)) : '';
      return [entry.id, usd(entry.deposit), match?.order ?? '', usd(amount), match ? (entry.deposit - amount) / 100 : ''  /* a number, so the CSV formula guard leaves a negative difference numeric */, match ? 'Matched' : 'Open', match?.note ?? ''];
    }), ['Batch status', own(state.closed, batch.id) ? 'Closed' : 'Open']] };
}
