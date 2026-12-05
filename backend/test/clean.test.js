const test = require('node:test');
const assert = require('node:assert');
const { clean } = require('../lib/clean');
const { summarize } = require('../lib/metrics');

const row = (o = {}) => ({ date: '2026-10-01', service: 'a', region: 'r', requests: 100, errors: 1, p95_ms: 50, cost_usd: 5, ...o });

test('exact duplicate is dropped', () => {
  const { rows, issues } = clean([row(), row()]);
  assert.equal(rows.length, 1);
  assert.match(issues[0].reason, /duplicate/);
});
test('negative cost is ignored but row stays', () => {
  const { rows } = clean([row({ cost_usd: -9 })]);
  assert.equal(rows[0].cost_usd, null);
  assert.equal(rows[0].requests, 100);
});
test('null p95 stays null and is left out of the average', () => {
  const { rows } = clean([row({ p95_ms: null }), row({ date: '2026-10-02', p95_ms: 100 })]);
  assert.equal(summarize(rows).services[0].p95, 100);
});
test('Payments-API casing is merged, and a clash with the real row is dropped', () => {
  const { rows, issues } = clean([row({ service: 'payments-api' }), row({ service: 'Payments-API', requests: 999 })]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].requests, 100);
  assert.equal(issues.length, 1);
});
test('rows come back sorted by date', () => {
  const { rows } = clean([row({ date: '2026-10-03' }), row({ date: '2026-10-01' })]);
  assert.equal(rows[0].date, '2026-10-01');
});
test('a service whose errors jump week on week is flagged', () => {
  const raw = [];
  for (let d = 1; d <= 14; d++) {
    const date = `2026-10-${String(d).padStart(2, '0')}`;
    raw.push(row({ date, service: 'bad', errors: d > 7 ? 5000 : 100, requests: 100000 }));
    raw.push(row({ date, service: 'fine', errors: 100, requests: 100000 }));
  }
  assert.deepEqual(summarize(clean(raw).rows).kpis.worsening, ['bad']);
});
