import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [input, output, option, override, ...extra] = process.argv.slice(2);
if (!input || !output || !/\.(html?|pdf)$/i.test(output) || resolve(input) === resolve(output) ||
    (option && (option !== '--lang' || !['en', 'zh'].includes(override))) || extra.length)
  throw new Error('Usage: node scripts/report.mjs input.json report.html|report.pdf [--lang en|zh]');
const a = JSON.parse(readFileSync(input, 'utf8').replace(/^\uFEFF/, ''));
const locale = String(override || a.language || a.userLanguage || 'en').trim().toLowerCase();
const zh = /^(zh|cmn|yue|wuu|nan|hak)(-|_|$)/.test(locale) || ['chinese','中文','汉语','漢語'].includes(locale);
const t = (en, cn) => zh ? cn : en;
const unknown = t('Unknown', '待确认');
const m = t('m', '米'), s = t('s', '秒'), unit = t('m/s', '米/秒');
const { start, end, pool, distance, walls = {}, finalAtWall = false } = a;
if (![start, end, pool, distance].every(Number.isFinite) || start < 0 || end <= start || pool <= 0 || distance <= 0 || distance > 10000 || Math.ceil(distance / pool) > 10000) throw new Error('Invalid timing, pool length or distance');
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
    row.groupInfo = `${metres} ${m} / ${dt.toFixed(1)} ${s}`;
    if (i === index - 1) row.elapsed = time - start;
    if (length === 1) row.duration = dt;
  }
  previous = index; previousTime = time;
}
for (let i = 1; i <= full; i++) if (walls[i] != null) group(i, Number(walls[i]));
if (partial) group(count, end);
const tail = !partial && previous === full ? end - previousTime : null;
const evidence = a.classification || {};
const flags = [];
let project = a.project || unknown;
if (a.equipment === 'none') project = 'DNF';
else if (a.equipment === 'monofin') project = 'DYN';
else if (a.equipment === 'bifins') {
  project = evidence.extraDolphin === true ? 'DYN' : 'DYNB';
  if (evidence.startUncertain) flags.push(t('Start technique unverified', '起点动作待确认'));
  if (evidence.turnUncertain) flags.push(t('Turn technique unverified', '转身动作待确认'));
  if (evidence.extraDolphin === undefined) flags.push(t('Dolphin kick classification provisional', '豚踢判断待确认'));
}
if (!['DNF', 'DYN', 'DYNB', unknown].includes(project)) throw new Error('Invalid project');
const types = project === unknown ? [] : project === 'DNF' ? ['pull', 'frog', 'push'] : project === 'DYNB' || a.equipment === 'bifins' ? ['scissor', 'dolphin'] : ['dolphin'];
const { scissorMode = 'cycles' } = a;
const byDownkick = scissorMode === 'downkicks';
if (!['cycles', 'downkicks'].includes(scissorMode) || (byDownkick && !types.includes('scissor')))
  throw new Error('Invalid scissorMode. Use cycles or downkicks for bifins.');
const labels = {
  pull: t('Arm pulls', '划手'), frog: t('Frog kicks', '蛙腿'), push: t('Push-offs', '蹬壁'),
  scissor: byDownkick ? t('Equivalent cycles', '折算组数') : t('Scissor cycles', '剪刀踢组'),
  dolphin: t('Dolphin cycles', '豚踢组')
};
// Convert once, before splitting a combined observation across laps. A glide never resets the count.
function cycleCounts(action) {
  if (!action || typeof action !== 'object') return action;
  if (Object.hasOwn(action, byDownkick ? 'scissor' : 'downkicks'))
    throw new Error('Use downkicks in downkick mode and scissor in cycle mode.');
  if (!byDownkick || !Object.hasOwn(action, 'downkicks')) return action;
  const { downkicks, ...other } = action;
  const bursts = Array.isArray(downkicks) ? downkicks : [downkicks];
  if (!bursts.length || bursts.some(n => !Number.isSafeInteger(n) || n < 0))
    throw new Error('Expected a downkick count or a nonempty list of whole downkick counts.');
  const total = bursts.reduce((sum, n) => sum + n, 0);
  if (!Number.isSafeInteger(total)) throw new Error('Invalid downkick total');
  return { ...other, scissor: total / 2 };
}
const counts = Object.fromEntries(Object.entries(a.actions || {}).map(([lap, action]) => [lap, cycleCounts(action)]));
const estimated = new Set((a.estimatedLaps || []).map(Number));
if ([...estimated].some(n => !Number.isInteger(n) || n < 1 || n > count)) throw new Error('Invalid estimated lap');
const actionGroups = (a.actionGroups || []).map(group => ({ ...group, counts: cycleCounts(group.counts) }));
for (const group of actionGroups) {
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
  row.actions = entry && types.length && types.every(type => Number.isFinite(entry[type])) ? entry : null;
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

const fmt = n => n == null ? '—' : n.toFixed(3);
const num = n => n == null ? '—' : String(+n.toFixed(3));
const sec = n => n == null ? '—' : n.toFixed(1);
const clock = n => {
  if (n == null) return '—';
  const tenths = Math.round(Number(n) * 10);
  return `${String(Math.floor(tenths / 600)).padStart(2,'0')}:${sec((tenths % 600)/10).padStart(4,'0')}`;
};
const join = x => x.filter(Boolean).join('   |   ');
const est = t('estimated','估算');
const whole = t('Total','全程');
const timed = Math.round(total);
const metric = t('Efficiency index','效率系数');
const actions = t('Actions','动作总数');
const totals = types.map(type => rows.every(r=>r.actions) ? rows.reduce((sum,r)=>sum+r.actions[type],0) : null);
const totalsText = types.map((type,i)=>`${labels[type]} ${num(totals[i])}`).join('   +   ');
const legend = [t('Mean speed (m/s, left axis)','平均速度（米/秒，左轴）'),t('Efficiency index (right axis)','效率系数（右轴）')];
const notes = [...flags];
if (a.distanceEstimated) notes.push(t('Distance, speeds and indices that depend on the final distance are estimates.', '总距离及依赖末段距离的速度、效率系数为估算值。'));
if (estimated.size) notes.push(t('Estimated counts affect action totals and efficiency.', '动作数含估算，相关合计和效率系数也含估算。'));
if (rows.some(r=>r.duration == null || r.actual == null)) notes.push(t('A dash indicates missing data.', '破折号表示数据缺失。'));
if (finalAtWall && tail == null) notes.push(t('Final touch time unknown.', '最后触壁时间待确认。'));
for (const g of a.gaps || []) {
  const desc = typeof g.description === 'string' ? g.description : g.description?.[zh ? 'zh':'en'];
  notes.push(`${g.start}–${g.end} ${s}  ${desc || t('Missing footage','画面缺失')}${g.estimated ? ` (${est})` : ''}`);
}
for (const r of rows.filter(r => r.estimatedTime))
  notes.push(t(`Lap ${r.index} uses the combined speed for ${r.groupInfo}.`, `第 ${r.index} 圈按合并区段 ${r.groupInfo} 估算速度。`));
for (const g of actionGroups) {
  const pairs = types.map(k => `${labels[k]} ${num(g.counts[k])}`).join(', ');
  notes.push(t(`Laps ${g.from}–${g.to} share the combined counts equally (${pairs}).`, `第 ${g.from}–${g.to} 圈合计动作平均分配（${pairs}）。`));
}
for (const i of a.glideOnly || []) notes.push(t(`Lap ${i} was a glide. Zero actions, one for the index.`, `第 ${i} 圈全程滑行，实际 0 次，计算效率按 1 次。`));
const first = rows.find(r=>r.distance===100 && r.elapsed!=null && r.index<=full);
const first100 = first ? t(`First 100 m in ${sec(first.elapsed)} s at ${fmt(100/first.elapsed)} m/s.`, `前 100 米用时 ${sec(first.elapsed)} 秒，均速 ${fmt(100/first.elapsed)} 米/秒。`) : '';
const name = String(a.athlete || unknown);
const dateTime = `${a.date || unknown}   ${a.time || unknown}`;
const marked = (v, flag) => flag && v !== '—' ? `${v}*` : v;
const signed = !!a.distanceEstimated;
const headings = [t('Lap','圈'),t('Distance (m)','距离（米）'),t('Time (s)','时间（秒）'),t('Split (s)','用时（秒）'),t('Speed (m/s)','速度（米/秒）'),
  ...(byDownkick ? [t('Downkicks','小踢次数')] : []),...types.map(k=>labels[k]),actions,metric];
function actionCells(values, flag) {
  // Show the underlying kicks without adding them to the weighted action count.
  if (byDownkick) values = [values[0] == null ? null : values[0] * 2, ...values];
  return values.map(n => marked(num(n), flag));
}
const tableRows = rows.map(r=>{
  const last = signed && r.index===count;
  return [String(r.index),marked(num(r.distance),last),sec(r.elapsed),sec(r.duration),marked(fmt(r.speed),r.estimatedTime || last),
    ...actionCells(types.map(k=>r.actions?.[k]),r.estimated),marked(num(r.actual),r.estimated),marked(fmt(r.efficiency),r.estimated || last)];
});
const totalRow = [whole,marked(num(distance),signed),sec(total),sec(total),marked(fmt(distance/total),signed),...actionCells(totals,estimated.size),marked(num(actual),estimated.size),marked(fmt(efficiency),estimated.size || signed)];
const events = [[t('Head under','头部入水'),clock(start)],...rows.slice(0,full).map(r=>[`${num(r.distance)} ${m}`,clock(walls[r.index])]),[t('Mouth out','嘴部出水'),clock(end)]];
const rules = [
  [t('Timing and splits','计时与分圈'),t('Start at zero when the entire head is submerged. The first contact by any body part with the opposite wall ends the lap and starts the next. Stop when the mouth clears the water.', '头部完全没入水中时从 0 秒起计。身体任何部位首次触及对端池壁时本圈结束，下一圈开始。嘴部首次出水时停止计时。'),
   t('For a wall finish, include time from touch to surfacing only in total breath-hold time. A partial lap ends at surfacing.', '池壁结束时，触壁至出水时间单列，只计入总闭气时间。池中结束时，末圈计至嘴部出水。')],
  [t('Speed and efficiency','速度与效率系数'),t('Divide lap distance by split time for lap speed. Divide total distance by total breath-hold time for overall speed.', '每圈均速等于本圈距离除以本圈用时。全程均速等于总距离除以总闭气时间。'),
   t('Index = distance² / (seconds × weighted actions). Use metres. Calculate each lap and the full dive separately. This index cannot measure oxygen use.', '效率系数 = 距离² ÷（用时 × 加权动作数）。距离用米，用时用秒。逐圈和全程分别计算。该系数无法直接反映耗氧量。')],
  [t('DYN · Monofin','DYN · 单蹼'),t('Count one active upkick and downkick as one dolphin cycle. Follow the heels relative to the hips. Exclude gliding and passive blade flex.', '脚跟相对髋部主动上踢和下踢各一次计一组豚踢。滑行和蹼面被动摆动不计。'),
   t('Include the first complete kick after each turn in the next lap. Exclude the push-off itself.', '转身后第一组完整豚踢归入下一圈。蹬壁本身不计入豚踢组数。')],
  [t('DYNB · Bifins','DYNB · 双蹼'),byDownkick
    ? t('Each completed alternating downkick counts as half a cycle. Keep half cycles across glides. Allow one dolphin cycle immediately after a turn push-off, before any glide.', '双脚交替时，每完成一次单脚下踢计 0.5 组。滑行前的半组照计。每次转身蹬壁后、滑行前允许一组豚踢。')
    : t('Each foot moves up and down once in opposition for one scissor cycle. Allow one dolphin cycle immediately after a turn push-off, before any glide.', '一只脚上下各踢一次，另一只脚同步反向动作，计一组剪刀踢。每次转身蹬壁后、滑行前允许一组豚踢。'),
   t('A dolphin kick at the start, after gliding or beyond that allowance means DYN. List both kick types. Use provisional DYNB if unclear.', '起点出发、滑行后或超出例外的豚踢归入 DYN。分列两种踢法。画面不清时暂归 DYNB 并标注。')],
  [t('DNF · No fins','DNF · 无蹼'),t('Count a pull when both arms sweep from the front past the sides to the rear. Count a frog kick when the legs recover, press out and close. Track each independently.', '双手从前方经身体两侧划至后方计一次划手，无需等手臂恢复前伸。收腿、外蹬并合拢计一次蛙腿。手腿分别计数。'),
   t('Each pull or kick counts as one. Each push-off counts as 1.5, including the start. Turn pushes belong to the next lap.', '划手、蛙腿各计 1 次，蹬壁计 1.5 次。起点蹬壁归入第一圈，转身蹬壁归入下一圈。')],
  [t('Glides and boundaries','滑行与跨圈动作'),byDownkick
    ? t('Assign kicks completed across a touch to the next lap. Exclude unfinished kicks, passive fin rebound and simply bringing the feet together.', '跨越触壁时刻才完成的踢腿归入下一圈。未完成的下踢、蹼片回弹和单纯并脚都不计。')
    : t('Assign an action completed across a touch to the following lap. Exclude an incomplete final cycle. Count a short kick if the full movement is visible.', '跨越触壁时刻才完成的动作归入下一圈。出水前未完成的动作不计。幅度虽小但完整的踢腿照常计数。'),
   t('A glide-only lap records zero actions. Use one for that lap in both the lap and overall index calculations.', '整圈仅滑行时，实际动作数记为 0。计算本圈和全程效率系数时，这一圈按 1 计。')],
  [t('Missing footage','画面缺失与估算'),t('Mark the missing interval. Use adjacent cadence only when it supports an estimate. Leave uncertain times unknown.', '标出缺失时间。仅在前后节奏提供依据时估算动作，无法确定的时点保留未知。'),
   t('If an intermediate touch is hidden, use combined speed. When only a two-lap action total is visible, divide it equally and mark both estimates.', '漏拍中间触壁时用合并区段均速。若只能确定两圈动作合计，将总数平均分配至两圈，标注估算并保留原合计。')],
  [t('Reading this dive','本次数据说明'),t('The table shows cumulative distance and time from submersion. Split time covers one lap. The video markers use the original recording clock.', '表格中距离和时间从正式入水开始累计，用时仅指该圈。原视频关键时点采用视频自身时间轴。'),
   partial ? t(`The final ${num(partial)} m includes surfacing. Compare this short lap separately from full lengths.`, `第 ${count} 圈为 ${num(partial)} 米，计至出水，宜与完整圈分开比较。`) :
   t('The final split stops at first wall contact. Use unrounded values for all calculations.', '最后一圈计至首次触壁。各项计算均采用未取整的原始数值。')]
];
const model = {
  lang:t('en','zh-CN'), title:t('Dynamic Apnea Analysis','动态闭气数据分析'), discipline:project,
  meta:join([`${t('Athlete','运动员')}  ${name}`,`${t('Pool','池长')}  ${num(pool)} ${m}${a.poolEstimated ? t(' (inferred)','（推定）'):''}`,dateTime]),
  facts:[[t('Distance','总距离'),`${marked(num(distance),signed)} ${m}`],[t('Breath-hold time','总闭气时间'),`${Math.floor(timed/60)} ${t('min','分')} ${timed%60} ${s}`],[t('Mean speed','全程平均速度'),`${marked(fmt(distance/total),signed)} ${unit}`],[t('Efficiency index','全程效率系数'),marked(fmt(efficiency),estimated.size||signed)]],
  summary:join([totalsText,`${actions} ${marked(num(actual),estimated.size)}`,calculationActions!=null && calculationActions!==actual && `${t('Index count','效率计算动作数')} ${num(calculationActions)}`,tail!=null && `${t('Touch to surfacing','触壁至出水')} ${sec(tail)} ${s}`]),
  chartTitle:t('Speed and efficiency by lap','每圈平均速度与效率系数'),legend,series:[rows.map(r=>r.speed),rows.map(r=>r.efficiency)],
  tableTitle:t('Lap breakdown','每圈明细'),headings,tableRows,totalRow,
  note:join([t('Distance and time are cumulative from full head submersion. Each split covers one lap.', '从头部完全没入水中计时。距离、时间为累计值，用时为单圈秒数。'),(estimated.size || signed || rows.some(r=>r.estimatedTime)) && `* ${est}`]),
  eventsTitle:t('Video timestamps','原视频关键时点'),events, first100, warnings:notes.join('  '),
  rulesTitle:t('How to read the report','数据分析规则'),rules,
  poolRule:t('This analysis assumes a 25 m or 50 m pool. Specify the length for any other pool.', '视频分析默认适用于 25 米或 50 米泳池。其他池长请在提供视频时注明。'),
  formula:efficiency==null ? t('Overall efficiency requires a supported action count for every lap.', '每一圈都需要有依据的动作数才能计算全程效率系数。') :
    `${metric} = ${num(distance)}² ÷ (${num(total)} × ${num(calculationActions)}) ≈ ${marked(fmt(efficiency),estimated.size||signed)}`,
  footer:join([name,project,`${num(distance)} ${m}`,dateTime]),page1:t('Page 1 of 2','第 1 页 / 共 2 页'),page2:t('Page 2 of 2','第 2 页 / 共 2 页')
};
function esc(x) {
  return String(x).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
}
function chart() {
  const colors=['#00797c','#b34d19'];
  const limits=model.series.map(vals=>Math.max(0.1,...vals)*1.12);
  const x=i=>count===1?410:88+i*644/(count-1);
  const y=(j,val)=>148-val/limits[j]*124;
  const lines=[], marks=[];
  for (let i=0;i<=4;i++) {
    const h=148-i*31;
    lines.push(`<path d="M56 ${h}H764" stroke="#d0dfde"/>`);
    limits.forEach((max,j)=>marks.push(`<text x="${j?772:48}" y="${h+4}" text-anchor="${j?'start':'end'}" fill="${colors[j]}">${(i*max/4).toFixed(2)}</text>`));
  }
  model.series.forEach((vals,j)=>vals.forEach((val,i)=>{
    if (val == null) return;
    const cx=x(i),cy=y(j,val),color=colors[j];
    if (vals[i-1]!=null) lines.push(`<line x1="${x(i-1)}" y1="${y(j,vals[i-1])}" x2="${cx}" y2="${cy}" stroke="${color}" stroke-width="2.3"/>`);
    marks.push(j ? `<rect x="${cx-4}" y="${cy-4}" width="8" height="8" fill="${color}"/>` : `<circle cx="${cx}" cy="${cy}" r="5" fill="${color}" stroke="white"/>`);
    const other=model.series[1-j][i];
    const above=other==null || (j ? cy<=y(0,other):cy<y(1,other));
    if(count<=12) marks.push(`<text x="${cx}" y="${cy+(above?-9:16)}" fill="${color}" text-anchor="middle" stroke="white" stroke-width="3" paint-order="stroke">${fmt(val)}</text>`);
  }));
  rows.forEach((r,i)=>{if(i%Math.ceil(count/18)===0 || i===count-1) marks.push(`<text x="${x(i)}" y="183" text-anchor="middle" fill="#526f74">${i+1}</text>`)});
  return `<svg viewBox="0 0 820 190" role="img" aria-label="${esc(model.chartTitle)}">${lines.join('')}${marks.join('')}</svg>`;
}
function renderHtml() {
  const cells=(values,tag='td')=>`<tr>${values.map(v=>`<${tag}>${esc(v)}</${tag}>`).join('')}</tr>`;
  const strip=(value,style='')=>value?`<div class="strip ${style}">${esc(value)}</div>`:'';
  const pairs=(values,cls)=>values.map(([k,v])=>`<div class="${cls}"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  const fields = {
    ...Object.fromEntries(Object.entries(model).map(([k,v])=>[k,esc(v)])),
    density:count>9?'dense':'',
    facts:pairs(model.facts,'fact'), events:pairs(events,'event'),
    plot:chart(),legend:`<span class="speed">● ${esc(legend[0])}</span><span class="eff">■ ${esc(legend[1])}</span>`,
    table:`<thead>${cells(headings,'th')}</thead><tbody>${tableRows.map(row=>cells(row)).join('')}</tbody><tfoot>${cells(totalRow)}</tfoot>`,
    first100:strip(first100),warnings:strip(model.warnings,'warn'),
    rules:rules.map(([h,...ps])=>`<section class="rule"><h3>${esc(h)}</h3>${ps.map(p=>`<p>${esc(p)}</p>`).join('')}</section>`).join('')
  };
  return readFileSync(new URL('../assets/template.html',import.meta.url),'utf8').replace(/\{\{(\w+)\}\}/g,(_,key)=>{
    if(!Object.hasOwn(fields,key)) throw new Error(`Missing template field ${key}`);
    return fields[key];
  });
}
if (/\.pdf$/i.test(output)) {
  const script = fileURLToPath(new URL('./report_pdf.py',import.meta.url));
  const candidates=process.env.PYTHON ? [process.env.PYTHON] : process.platform==='win32'?['python','py','python3']:['python3','python'];
  let run;
  for(const python of candidates){
    run=spawnSync(python,['-X','utf8',script,resolve(output)],{encoding:'utf8',input:JSON.stringify(model),windowsHide:true,timeout:60000});
    if(run.status===0) break;
    if(!run.error && run.stderr && !run.stderr.includes('ModuleNotFoundError')) break;
  }
  if(run.status!==0) throw new Error(`PDF export needs Python 3 and ReportLab. You can also generate .html and print it.\n${run.stderr || run.error || ''}`);
} else writeFileSync(output,renderHtml(),'utf8');
