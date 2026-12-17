import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node report.mjs analysis.json report.html');
const a = JSON.parse(readFileSync(input, 'utf8'));
const { start, end, pool, distance, walls = {}, finalAtWall = false } = a;
if (![start, end, pool, distance].every(Number.isFinite) || start < 0 || end <= start || pool <= 0 || distance <= 0 || distance > 10000) throw new Error('Invalid timing, pool length or distance');
if (![25, 50].includes(pool) && !a.poolUserSpecified) throw new Error('Other pool lengths require an explicit user-provided length');
if (!['monofin', 'bifins', 'none', 'unknown'].includes(a.equipment || 'unknown')) throw new Error('Invalid equipment');
const full = Math.floor(distance / pool);
const partial = distance % pool;
const count = full + (partial ? 1 : 0);
if (Object.keys(walls).some(k => !/^[1-9]\d*$/.test(k) || +k > full)) throw new Error('Invalid wall number');
if (finalAtWall && partial) throw new Error('Final wall requires an exact pool multiple');
const rows = Array.from({ length: count }, (_, i) => ({ index: i + 1, distance: Math.min((i + 1) * pool, distance), segment: Math.min(pool, distance - i * pool), elapsed: null, duration: null, speed: null, estimatedTime: false }));
let previous = 0, previousTime = start;
function group(index, time) {
  if (!Number.isFinite(time) || time <= previousTime || time > end) throw new Error('Wall times must increase and precede surfacing');
  const length = index - previous;
  const dt = time - previousTime;
  const metres = rows.slice(previous, index).reduce((sum, row) => sum + row.segment, 0);
  for (let i = previous; i < index; i++) {
    const row = rows[i]; row.speed = metres / dt; row.estimatedTime = length > 1;
    row.groupInfo = `${metres} �� / ${dt.toFixed(1)} ��`;
    if (length === 1) { row.duration = dt; row.elapsed = time - start; }
  }
  previous = index; previousTime = time;
}
for (let i = 1; i <= full; i++) if (walls[i] != null) group(i, Number(walls[i]));
if (partial) group(count, end);
const tail = finalAtWall && previous === full ? end - previousTime : null;
const evidence = a.classification || {};
const flags = [];
let project = a.project || '��ȷ��';
if (a.equipment === 'none') project = 'DNF';
else if (a.equipment === 'monofin') project = 'DYN';
else if (a.equipment === 'bifins') {
  project = evidence.extraDolphin === true ? 'DYN' : 'DYNB';
  if (evidence.startUncertain) flags.push('��㶯����ȷ��');
  if (evidence.turnUncertain) flags.push('ת��������ȷ��');
  if (evidence.extraDolphin === undefined) flags.push('�������жϴ�ȷ��');
}
if (!['DNF', 'DYN', 'DYNB', '��ȷ��'].includes(project)) throw new Error('Invalid project');
const types = project === 'DNF' ? ['pull', 'frog', 'push'] : project === 'DYNB' || a.equipment === 'bifins' ? ['scissor', 'dolphin'] : ['dolphin'];
const labels = { pull: '����', frog: '����', push: '�ű�', scissor: '��������', dolphin: '������' };
const counts = structuredClone(a.actions || {});
const estimated = new Set((a.estimatedLaps || []).map(Number));
if ([...estimated].some(n => !Number.isInteger(n) || n < 1 || n > count)) throw new Error('Invalid estimated lap');
for (const group of a.actionGroups || []) {
  if (!Number.isInteger(group.from) || !Number.isInteger(group.to) || group.from < 1 || group.to > count || group.from >= group.to || !group.counts || types.some(type => !Number.isFinite(group.counts[type]) || group.counts[type] < 0)) throw new Error('Invalid combined action counts');
  for (let lap = group.from; lap <= group.to; lap++) {
    if (counts[lap]) throw new Error('Overlapping action counts');
    counts[lap] = Object.fromEntries(types.map(type => [type, group.counts[type] / (group.to - group.from + 1)]));
    estimated.add(lap);
  }
}
for (const [key, action] of Object.entries(counts)) {
  const n = Number(key);
  if (!Number.isInteger(n) || n < 1 || n > count || !action || typeof action !== 'object' || Object.entries(action).some(([type, value]) => !types.includes(type) || !Number.isFinite(value) || value < 0)) throw new Error('Invalid action count');
}
for (const row of rows) {
  const entry = counts[row.index];
  row.actions = entry && types.every(type => Number.isFinite(entry[type])) ? entry : null;
  row.estimated = estimated.has(row.index);
  row.actual = row.actions ? types.reduce((sum, type) => sum + row.actions[type] * (type === 'push' ? 1.5 : 1), 0) : null;
  row.calculationActions = row.actual === 0 && a.glideOnly?.includes(row.index) ? 1 : row.actual;
  row.efficiency = row.calculationActions > 0 && row.duration ? row.segment ** 2 / (row.duration * row.calculationActions) : null;
}
if ((a.glideOnly || []).some(n => !Number.isInteger(n) || n < 1 || n > count || rows[n - 1].actual !== 0)) throw new Error('A glide-only lap requires confirmed zero actions');
const actual = rows.every(row => row.actual !== null) ? rows.reduce((sum, row) => sum + row.actual, 0) : null;
const calculationActions = rows.every(row => row.calculationActions !== null && row.calculationActions > 0) ? rows.reduce((sum, row) => sum + row.calculationActions, 0) : null;
const total = end - start;
const efficiency = calculationActions ? distance ** 2 / (total * calculationActions) : null;
const fmt = n => n == null ? '��ȷ��' : Number(n.toFixed(3)).toString();
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const label = value => esc(value || '����д');
const round = Math.round(total);
const totalLabel = `${Math.floor(round / 60)} �� ${round % 60} ��`;
let html = readFileSync(fileURLToPath(new URL('../assets/template.html', import.meta.url)), 'utf8');
html = html.replace(/<p class="intro">[\s\S]*?<\/p>/, '');
html = html.replace('<span class="badge">ʾ������</span>', '<span class="badge">��Ƶ����</span>');
html = html.replace(/<p class="lead">�˶�Ա��[\s\S]*?<\/p>/, `<p class="lead">�˶�Ա��${label(a.athlete)}��������Ŀ��${project}�������س���${pool} ��${a.poolEstimated ? '���ƶ���' : ''}<br>���ڣ�${label(a.date)}������ʱ�䣺${label(a.time)}</p>`);
html = html.replace(/<div class="facts">[\s\S]*?<\/div><\/div>/, `<div class="facts"><div class="fact"><span>�ܾ���</span><b>${distance} ��</b></div><div class="fact"><span>�ܱ���ʱ��</span><b>${totalLabel}</b></div><div class="fact"><span>ȫ��ƽ���ٶ�</span><b>${fmt(distance / total)} ��/��</b></div><div class="fact"><span>ȫ��Ч��ϵ��${estimated.size ? '�������㣩' : ''}</span><b>${fmt(efficiency)}</b></div></div>`);
const totals = types.map(type => `${labels[type]} ${rows.every(row => row.actions) ? fmt(rows.reduce((sum, row) => sum + row.actions[type], 0)) : '��ȷ��'}`).join('������');
html = html.replace(/<div class="strip">ȫ�̶���[\s\S]*?<\/div>/, `<div class="strip">ȫ�̶�����${totals}������ʵ�ʶ������� ${fmt(actual)}������ϵ�������ö����� ${fmt(calculationActions)}${tail == null ? '' : `��������������ˮ ${tail.toFixed(1)} ��`}${flags.length ? `������${flags.join('��')}` : ''}</div>`);
const graph = (key, color, min, max) => {
  const pts = rows.map((row, i) => row[key] == null ? null : [105 + (count === 1 ? 310 : i * 620 / (count - 1)), 130 - (row[key] - min) / (max - min) * 95]);
  return pts.map((p, i) => p ? `${i && pts[i - 1] ? `<line x1="${pts[i - 1][0]}" y1="${pts[i - 1][1]}" x2="${p[0]}" y2="${p[1]}" stroke="${color}" stroke-width="3"/>` : ''}<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${color}"/><text x="${p[0]}" y="${p[1]-8}" text-anchor="middle" fill="${color}">${fmt(rows[i][key])}</text>` : '').join('');
};
const vmax = Math.max(1, ...rows.map(r => r.speed || 0)) * 1.1, emax = Math.max(1, ...rows.map(r => r.efficiency || 0)) * 1.1;
const graphHtml = `<h2>ÿȦ�ٶ���Ч��ϵ��</h2><p class="note"><span style="color:#087b7d">�� ƽ���ٶȣ���/�룬���ᣩ</span>��<span style="color:#d06b35">�� Ч��ϵ�������ᣩ</span></p><svg class="chart" viewBox="0 0 830 160" role="img" aria-label="ÿȦƽ���ٶȺ�Ч��ϵ��˫������"><path d="M57 35H755 M57 82H755 M57 130H755 M57 35V130 M755 35V130" fill="none" stroke="#dce9e7"/><text x="4" y="39">${fmt(vmax)}</text><text x="4" y="134">0</text><text x="765" y="39">${fmt(emax)}</text><text x="765" y="134">0</text>${graph('speed','#087b7d',0,vmax)}${graph('efficiency','#d06b35',0,emax)}${rows.map((r,i)=>`<text x="${105 + (count === 1 ? 310 : i * 620 / (count - 1))}" y="153" text-anchor="middle">${r.index}</text>`).join('')}</svg>`;
html = html.replace(/<h2>ÿȦ�ٶ���Ч��ϵ��<\/h2>[\s\S]*?<\/svg>/, graphHtml);
const headers = types.map(type => `<th>${labels[type]}</th>`).join('');
const body = rows.map(row => `<tr><td>${row.index}</td><td>${row.distance} ��</td><td>${row.elapsed == null ? '��ȷ��' : row.elapsed.toFixed(1)+' ��'}</td><td>${row.duration == null ? '��ȷ��' : row.duration.toFixed(1)+' ��'}</td><td>${fmt(row.speed)}${row.estimatedTime ? '�����㣩' : ''}</td>${types.map(type => `<td>${row.actions ? fmt(row.actions[type]) : '��ȷ��'}</td>`).join('')}<td>${fmt(row.actual)}${row.estimated ? '�����㣩' : ''}</td><td>${fmt(row.efficiency)}${row.efficiency != null && row.estimated ? '�������㣩' : ''}</td></tr>`).join('');
html = html.replace(/<div class="scroll"><table>[\s\S]*?<\/table><\/div>/, `<div class="scroll"><table><thead><tr><th>Ȧ</th><th>�ۼƾ���</th><th>ʱ��</th><th>��ʱ</th><th>�ٶ�</th>${headers}<th>��������</th><th>Ч��ϵ��</th></tr></thead><tbody>${body}<tr class="total"><td>ȫ��</td><td>${distance} ��</td><td>${total.toFixed(1)} ��</td><td>${total.toFixed(1)} ��</td><td>${fmt(distance/total)}</td>${types.map(type=>`<td>${rows.every(r=>r.actions)?fmt(rows.reduce((s,r)=>s+r.actions[type],0)):'��ȷ��'}</td>`).join('')}<td>${fmt(actual)}</td><td>${fmt(efficiency)}${estimated.size && efficiency!=null ? '�������㣩' : ''}</td></tr></tbody></table></div>`);
html = html.replace(/<p class="note">ʱ�����ʽ��ˮ��ʱ��[\s\S]*?<\/p>/, '<p class="note">ʱ�����ʽ��ˮ��ʱ���ٶȵ�λΪ��/�룻����ȱʧʱ������ȷ��״̬��</p>');
const gaps = (a.gaps || []).map(g => `${esc(g.start)}�C${esc(g.end)} �룺${esc(g.description || '����ȱʧ')}${g.estimated ? '�������㣩' : ''}`).join('��');
const groupNotes = rows.filter(r=>r.estimatedTime).map(r=>`�� ${r.index} Ȧ�ٶȰ����� ${r.groupInfo} ����`).join('��');
const actionNotes = (a.actionGroups || []).map(g => `�� ${g.from}�C${g.to} Ȧ�����ϼƣ�${types.map(type => `${labels[type]} ${fmt(g.counts[type])}`).join('��')}����ƽ������`).join('��');
const glide = (a.glideOnly || []).map(n => `�� ${n} Ȧȫ�̻��У�ʵ�� 0��ϵ�����㰴 1`).join('��');
html = html.replace(/<div class="strip warn">����ȱʧʾ����[\s\S]*?<\/div>/, gaps || groupNotes || actionNotes || glide || flags.length ? `<div class="strip warn">${[gaps,groupNotes,actionNotes,glide,flags.join('��')].filter(Boolean).join('��')}</div>` : '');
html = html.replace('������Ƹ� �� ʾ����������ʵ�ʳɼ�','��Ƶ��������').replace('������Ƹ� �� ������ȷ��Ҫ������','��Ƶ��������');
writeFileSync(output, html);

