import { useEffect, useState } from 'react';

const n = (v) => v.toLocaleString('en-US', { maximumFractionDigits: 0 });
const pct = (v) => (v * 100).toFixed(2) + '%';

// Tiny line chart of daily error rate
function Spark({ vals }) {
  const real = vals.filter((x) => x != null);
  if (real.length < 2) return null;
  const max = Math.max(...real) || 1, w = 120, h = 24;
  const pts = vals
    .map((x, i) => (x == null ? null : `${((i / (vals.length - 1)) * w).toFixed(1)},${(h - (x / max) * (h - 2) - 1).toFixed(1)}`))
    .filter(Boolean)
    .join(' ');
  return (
    <svg width={w} height={h} role="img" aria-label="daily error rate">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export default function App() {
  const [meta, setMeta] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [f, setF] = useState({ service: '', q: '', from: '', to: '' });

  useEffect(() => {
    fetch('/api/meta').then((r) => r.json()).then(setMeta)
      .catch(() => setError('Could not reach the API. Start the backend first (npm start in backend/).'));
  }, []);

  useEffect(() => {
    let stale = false; // ignore old responses if the filters changed again
    const p = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => v && p.set(k, v));
    fetch('/api/summary?' + p).then((r) => r.json())
      .then((d) => { if (!stale) setData(d); })
      .catch(() => setError('Could not reach the API. Start the backend first (npm start in backend/).'));
    return () => { stale = true; };
  }, [f]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (error) return <main><p className="alert">{error}</p></main>;
  if (!data || !meta) return <main><p className="sub">Loading…</p></main>;

  const { kpis: k, range, services } = data;
  const o = k.overall, t = k.total;
  const cards = [
    ['Services getting worse', k.comparable ? k.worsening.length : '–',
      k.comparable ? 'Last 7 days vs the 7 before' : 'Pick a range of 14+ days to compare weeks'],
    ['Error rate', pct(t.errorRate),
      o ? `Last 7 days: ${pct(o.recent.errorRate)} (was ${pct(o.prior.errorRate)})` : 'Whole range'],
    ['Cost', '$' + n(t.cost),
      o ? `Last 7 days: $${n(o.recent.cost)} (was $${n(o.prior.cost)})` : 'Whole range'],
  ];

  return (
    <main>
      <h1>Service health</h1>
      <p className="sub">
        {range.days ? `${range.from} to ${range.to} (${range.days} days)` : 'No data for these filters'}
      </p>

      <div className="filters">
        <label>Service
          <select value={f.service} onChange={set('service')}>
            <option value="">All services</option>
            {meta.services.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label>Search
          <input value={f.q} onChange={set('q')} placeholder="e.g. api" />
        </label>
        <label>From
          <input type="date" value={f.from} min={meta.from} max={meta.to} onChange={set('from')} />
        </label>
        <label>To
          <input type="date" value={f.to} min={meta.from} max={meta.to} onChange={set('to')} />
        </label>
      </div>

      {k.worsening.length > 0 && (
        <div className="alert">Check {k.worsening.join(', ')}: worse than the week before.</div>
      )}

      <div className="kpis">
        {cards.map(([label, value, note]) => (
          <div className="kpi" key={label}>
            <span>{label}</span><b>{value}</b><span>{note}</span>
          </div>
        ))}
      </div>

      <div className="scroll">
        <table>
          <thead>
            <tr><th>Service</th><th>Requests</th><th>Error rate</th><th>p95</th><th>Cost</th><th>Daily error rate</th></tr>
          </thead>
          <tbody>
            {services.length === 0 && (
              <tr><td colSpan="6" className="empty">Nothing matches. Widen the dates or clear the search.</td></tr>
            )}
            {services.map((s) => {
              const bad = s.trend && s.trend.flags.length > 0;
              return (
                <tr key={s.service} className={bad ? 'worse' : ''}>
                  <td>
                    {s.service}
                    <span className="region">{s.region}</span>
                    {bad && <span className="why">{s.trend.flags.join('; ')}</span>}
                  </td>
                  <td>{n(s.requests)}</td>
                  <td>{pct(s.errorRate)}</td>
                  <td>{s.p95 ? Math.round(s.p95) + ' ms' : '–'}</td>
                  <td>${n(s.cost)}</td>
                  <td><Spark vals={s.daily} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <details>
        <summary>{meta.issues.length} data problems fixed automatically</summary>
        <ul>
          {meta.issues.map((i, idx) => (
            <li key={idx}>{i.row.date} {i.row.service}: {i.reason}. {i.action}.</li>
          ))}
        </ul>
      </details>
    </main>
  );
}
