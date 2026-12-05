// Turns the raw usage rows into rows we can trust, and keeps a list of what we changed.
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function clean(raw) {
  const rows = [];
  const issues = []; // { reason, action, row }
  const seen = new Map(); // "date|service" -> row we kept

  for (const r of raw) {
    const row = { ...r, service: String(r.service || '').trim().toLowerCase() };

    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date || '') || !row.service) {
      issues.push({ reason: 'missing date or service', action: 'dropped', row: r });
      continue;
    }
    if (!isNum(row.requests) || !isNum(row.errors) || row.requests < 0 || row.errors < 0 || row.errors > row.requests) {
      issues.push({ reason: 'requests/errors missing or impossible', action: 'dropped', row: r });
      continue;
    }
    if (!isNum(row.cost_usd) || row.cost_usd < 0) {
      issues.push({ reason: 'cost missing or negative', action: 'cost ignored, rest of row kept', row: r });
      row.cost_usd = null;
    }
    if (!isNum(row.p95_ms) || row.p95_ms <= 0) {
      issues.push({ reason: 'p95 missing', action: 'p95 ignored, rest of row kept', row: r });
      row.p95_ms = null;
    }

    const key = row.date + '|' + row.service;
    const prev = seen.get(key);
    if (prev) {
      const same = ['requests', 'errors', 'p95_ms', 'region'].every((k) => prev[k] === row[k]);
      issues.push(same
        ? { reason: 'exact duplicate', action: 'dropped the copy', row: r }
        : { reason: 'same service and day twice with different numbers (looks mislabelled)', action: 'dropped, kept the first', row: r });
      continue;
    }
    seen.set(key, row);
    rows.push(row);
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  return { rows, issues };
}

module.exports = { clean };
