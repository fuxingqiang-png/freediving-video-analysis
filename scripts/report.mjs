import { readFileSync, writeFileSync } from 'node:fs';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node report.mjs analysis.json report.html');
const { start, end, pool, distance, project, walls = {}, finalAtWall = false } = JSON.parse(readFileSync(input, 'utf8'));
if (![start, end, pool, distance].every(Number.isFinite) || end <= start || ![25, 50].includes(pool) || distance <= 0 || !['DYN', 'DYNB', 'DNF'].includes(project)) throw new Error('Invalid analysis');
const completed = Math.floor(distance / pool);
if (Object.keys(walls).some(key => !/^\d+$/.test(key) || +key < 1 || +key > completed)) throw new Error('Invalid wall number');
if (finalAtWall && distance % pool !== 0) throw new Error('Final wall requires a full length');
const rows = [];
let previous = 0;
let previousTime = start;
function segment(index, time, metres) {
  if (!Number.isFinite(time) || time <= previousTime || time > end) throw new Error('Invalid wall timing');
  const duration = time - previousTime;
  const count = index - previous;
  for (let i = previous + 1; i <= index; i++) rows.push({ index: i, distance: Math.min(i * pool, distance), time: count === 1 ? time - start : null, duration: count === 1 ? duration : null, speed: metres / duration, estimated: count > 1, groupDuration: duration, groupDistance: metres });
  previous = index;
  previousTime = time;
}
for (let i = 1; i <= completed; i++) if (walls[i] != null) segment(i, Number(walls[i]), (i - previous) * pool);
if (distance % pool) segment(completed + 1, end, distance - previous * pool);
else for (let i = previous + 1; i <= completed; i++) rows.push({ index: i, distance: i * pool, time: null, duration: null, speed: null });
const total = end - start;
const tail = finalAtWall && previous === completed ? end - previousTime : null;
const max = Math.max(1, ...rows.map(row => row.speed || 0)) * 1.1;
const points = rows.map((row, i) => row.speed == null ? null : [60 + (rows.length === 1 ? 300 : i * 600 / (rows.length - 1)), 160 - row.speed / max * 130]);
let plot = '';
for (let i = 1; i < points.length; i++) if (points[i] && points[i - 1]) plot += `<line x1="${points[i - 1][0]}" y1="${points[i - 1][1]}" x2="${points[i][0]}" y2="${points[i][1]}" stroke="#087b7b" stroke-width="3"/>`;
points.forEach((point, i) => { if (point) plot += `<circle cx="${point[0]}" cy="${point[1]}" r="5" fill="${rows[i].estimated ? '#b36a25' : '#087b7b'}"/><text x="${point[0]}" y="190" text-anchor="middle">${i + 1}</text>`; });
const table = rows.map(row => `<tr><td>${row.index}</td><td>${row.distance}</td><td>${row.time == null ? '��ȷ��' : row.time.toFixed(1) + ' ��'}</td><td>${row.duration == null ? '��ȷ��' : row.duration.toFixed(1)}</td><td>${row.speed == null ? '��ȷ��' : row.speed.toFixed(3)}</td><td>${row.estimated ? `���ξ��ٹ��㣨${row.groupDistance} �� / ${row.groupDuration.toFixed(1)} �룩` : row.speed == null ? '���ڴ�ȷ��' : '���ṩ'}</td></tr>`).join('');
const rounded = Math.round(total * 10) / 10;
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>����Ǳ��������</title><style>body{font:16px/1.6 system-ui,sans-serif;background:#eef4f3;color:#153b43}main{max-width:900px;margin:auto}section{background:white;border-radius:12px;padding:20px;margin:15px}table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #ddd;text-align:left}svg{width:100%}</style><main><section><h1>��̬������������</h1><p>${project} �� ${pool} �׳� �� ${distance} �� �� �ܱ��� ${Math.floor(rounded / 60)} �� ${(rounded % 60).toFixed(1)} �� �� ȫ�̾��� ${(distance / total).toFixed(3)} ��/��${tail == null ? '' : ` �� ��������ˮ ${tail.toFixed(1)} ��`}</p><p>�����ṩ�Ĺؼ�ʱ�̼��㡣��˶Թؼ�ʱ�̺Ͳ�ȷ���ԡ�</p></section><section><h2>ÿ�̾��٣���/�룩</h2><svg viewBox="0 0 720 200" role="img">${plot}</svg><table><thead><tr><th>��</th><th>����</th><th>ʱ��</th><th>��ʱ���룩</th><th>��/��</th><th>����</th></tr></thead><tbody>${table}</tbody></table></section></main></html>`;
writeFileSync(output, html);

