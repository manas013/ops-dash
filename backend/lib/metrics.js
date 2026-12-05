const WINDOW = 7; // days compared against the 7 days before them

const sum = (rows, k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
const rate = (rows) => { const q = sum(rows, 'requests'); return q ? sum(rows, 'errors') / q : 0; };

// p95 can't be summed, so average it weighted by traffic. Rows without p95 are skipped.
function p95(rows) {
  const ok = rows.filter((r) => r.p95_ms != null);
  const w = sum(ok, 'requests');
  return w ? ok.reduce((s, r) => s + r.p95_ms * r.requests, 0) / w : null;
}

function stats(rows) {
  return { requests: sum(rows, 'requests'), errors: sum(rows, 'errors'), errorRate: rate(rows), p95: p95(rows), cost: sum(rows, 'cost_usd') };
}

// Compare the last 7 days with the 7 before. Weekends are quieter, so we always compare full weeks.
function trend(rows, dates) {
  const recentDates = dates.slice(-WINDOW), priorDates = dates.slice(-2 * WINDOW, -WINDOW);
  if (recentDates.length < WINDOW || priorDates.length < WINDOW) return null;
  const rec = rows.filter((r) => recentDates.includes(r.date));
  const pri = rows.filter((r) => priorDates.includes(r.date));
  if (!rec.length || !pri.length) return null;
  const a = stats(rec), b = stats(pri);
  const flags = [];
  if (a.errorRate >= b.errorRate * 1.5 && a.errorRate - b.errorRate >= 0.005)
    flags.push(`error rate ${(b.errorRate * 100).toFixed(1)}% → ${(a.errorRate * 100).toFixed(1)}%`);
  if (a.p95 && b.p95 && a.p95 >= b.p95 * 1.3 && a.p95 - b.p95 >= 30)
    flags.push(`p95 ${Math.round(b.p95)} ms → ${Math.round(a.p95)} ms`);
  return { recent: a, prior: b, flags };
}

function summarize(rows, { service, from, to, q } = {}) {
  let r = rows;
  if (from) r = r.filter((x) => x.date >= from);
  if (to) r = r.filter((x) => x.date <= to);
  if (q) r = r.filter((x) => x.service.includes(q.toLowerCase()));
  if (service) r = r.filter((x) => x.service === service);

  const dates = [...new Set(r.map((x) => x.date))].sort();
  const names = [...new Set(r.map((x) => x.service))].sort();
  const services = names.map((name) => {
    const own = r.filter((x) => x.service === name);
    return {
      service: name, region: own[0].region, ...stats(own),
      trend: trend(own, dates),
      daily: dates.map((d) => { const day = own.find((x) => x.date === d); return day ? day.errors / day.requests : null; }),
    };
  });
  return {
    range: { from: dates[0] || null, to: dates[dates.length - 1] || null, days: dates.length },
    kpis: {
      worsening: services.filter((s) => s.trend && s.trend.flags.length).map((s) => s.service),
      comparable: dates.length >= 2 * WINDOW,
      overall: trend(r, dates),
      total: stats(r),
    },
    services,
  };
}

module.exports = { summarize, stats };
