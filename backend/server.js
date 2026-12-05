const http = require('http');
const fs = require('fs');
const path = require('path');
const { clean } = require('./lib/clean');
const { summarize } = require('./lib/metrics');

const file = process.env.DATA_FILE || path.join(__dirname, 'data', 'service-usage.json');
if (!fs.existsSync(file)) {
  console.error(`Can't find ${file}\nPut service-usage.json in backend/data/ and run again.`);
  process.exit(1);
}
const { rows, issues } = clean(JSON.parse(fs.readFileSync(file, 'utf8')));
const services = [...new Set(rows.map((r) => r.service))].sort();
console.log(`Loaded ${rows.length} rows, ${issues.length} problems handled.`);

const send = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(body));
};

const port = process.env.PORT || 3000;
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/summary') {
    const p = url.searchParams;
    return send(res, 200, summarize(rows, { service: p.get('service'), from: p.get('from'), to: p.get('to'), q: p.get('q') }));
  }
  if (url.pathname === '/api/meta') {
    return send(res, 200, { services, from: rows[0].date, to: rows[rows.length - 1].date, issues });
  }
  send(res, 404, { error: 'not found' });
}).listen(port, () => console.log(`API running on http://localhost:${port}`));
