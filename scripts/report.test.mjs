import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./report.mjs', import.meta.url));
function example(path) {
  const md = readFileSync(new URL(path, import.meta.url), 'utf8');
  return JSON.parse(md.split('```json')[1].split('```')[0]);
}
const dnf = example('../README.md');
const fins = example('../references/input.md');
function render(data, lang, ext = 'html') {
  const dir = mkdtempSync(join(tmpdir(), 'apnea-test-'));
  try {
    const input = join(dir, 'analysis.json'), output = join(dir, 'out.' + ext);
    writeFileSync(input, JSON.stringify(data));
    const args = [script, input, output];
    if (lang) args.push('--lang', lang);
    const result = spawnSync(process.execPath, args, {encoding: 'utf8', timeout: 70000});
    assert.equal(result.status, 0, result.stderr);
    if (ext === 'pdf') return readFileSync(output);
    const html = readFileSync(output, 'utf8');
    assert.doesNotMatch(html, /\{\{\w+\}\}|\uFFFD|NaN|Infinity|undefined/);
    assert.equal(html.match(/<article /g).length, 2);
    return html;
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
}
function numbers(html) {
  return html.match(/<tbody>[\s\S]*?<\/tfoot>/)[0].replace(/Total|全程/g, '');
}

test('English for non-Chinese and unspecified locales, including both pages', () => {
  for (const userLanguage of [undefined, 'en-US', 'fr', 'ja-JP', 'es']) {
    const html = render({...dnf, userLanguage});
    assert.match(html, /<html lang="en">/);
    assert.match(html, /Speed and efficiency by lap/);
    assert.match(html, /How to read the report/);
    assert.doesNotMatch(html, /\p{Script=Han}/u);
  }
});
test('Chinese tags, language preference and CLI precedence', () => {
  for (const userLanguage of ['zh-Hans', 'zh_TW', 'zh-Hant', 'yue']) {
    const html = render({...dnf, userLanguage});
    assert.match(html, /<html lang="zh-CN">/);
    assert.match(html, /数据分析规则/);
  }
  assert.match(render({...dnf, userLanguage:'fr', language:'zh'}), /每圈明细/);
  assert.match(render({...dnf, userLanguage:'zh', language:'en'}), /Lap breakdown/);
  assert.match(render({...dnf, language:'zh'}, 'en'), /Page 2 of 2/);
  assert.match(render(fins, 'zh'), /第 2 页/);
});
test('DNF weights, final touch and overall time are identical in both languages', () => {
  const en = render(dnf), zh = render(dnf,'zh');
  assert.equal(numbers(en), numbers(zh));
  assert.match(en, /1 min 42 s/);
  assert.match(en, /Touch to surfacing 2.0 s/);
  assert.match(zh, /触壁至出水 2.0 秒/);
  assert.match(en, /First 100 m in 100.0 s at 1.000 m\/s/);
  assert.match(en, /Actions 37/);
  assert.match(en, /<td>17.5<\/td><td>2.857<\/td>/);
  assert.match(en, /<td>2.650<\/td>/);
});
test('Bifin totals, partial distance, estimates and notes are localized', () => {
  const en = render(fins), zh = render(fins, 'zh');
  assert.equal(numbers(en), numbers(zh));
  assert.match(en, /DYNB<\/span>/);
  assert.match(en, /Feet obscured \(estimated\)/);
  assert.match(zh, /脚部被遮挡 \(估算\)/);
  assert.match(en, /final 43 m/);
  assert.match(en, /3.032\*/);
  assert.doesNotMatch(zh, /Feet obscured|Lap breakdown|estimated/);
  assert.doesNotMatch(en, /\p{Script=Han}/u);
});
test('Dolphin kick outside the exception, or uncertain turn', () => {
  const extra = render({...fins, classification:{extraDolphin:true}});
  assert.match(extra, /DYN<\/span>/);
  assert.match(extra, /Scissor cycles 87/);
  const provisional = render({...fins, classification:{turnUncertain:true}});
  assert.match(provisional, /DYNB<\/span>/);
  assert.match(provisional, /Turn technique unverified/);
});
test('A monofin glide-only partial length has zero actions and one for efficiency', () => {
  const data = {equipment:'monofin', start:1, end:29, pool:25, distance:28, walls:{1:26},
    actions:{1:{dolphin:12},2:{dolphin:0}}, glideOnly:[2]};
  const html = render(data);
  assert.match(html, /Actions 12/);
  assert.match(html, /Index count 13/);
  assert.match(html, /<td>0<\/td><td>3.000<\/td>/);
  assert.equal(numbers(html), numbers(render(data, 'zh')));
});
test('Missing touch preserves combined speed and equally divided action counts', () => {
  const html = render({...dnf, walls:{2:110}, actions:{},
    actionGroups:[{from:1, to:2, counts:{pull:17,frog:17,push:2}}]});
  assert.match(html, /<td>—<\/td><td>—<\/td><td>1.000\*<\/td>/);
  assert.match(html, /8.5\*/);
  assert.match(html, /2.650\*/);
  assert.match(html, /share the combined counts equally/);
});
test('Missing observations stay unknown and user text is escaped', () => {
  const html = render({...dnf, athlete:'A <script> & B', actions:{}});
  assert.match(html, /A &lt;script&gt; &amp; B/);
  assert.match(html, /Actions —/);
  assert.match(html, /Overall efficiency requires/);
});
test('Unsupported pool assumptions, impossible timing and false glides fail', () => {
  assert.throws(()=>render({...dnf, pool:20}), /pool lengths/);
  assert.throws(()=>render({...dnf, walls:{1:80,2:70}}), /Wall times/);
  assert.throws(()=>render({...dnf, glideOnly:[1]}), /confirmed zero/);
});
test('PDF export in English and Chinese', {skip: !process.env.TEST_PDF}, () => {
  for (const lang of ['en', 'zh']) {
    const pdf = render(fins, lang, 'pdf').toString('latin1');
    assert.ok(pdf.startsWith('%PDF-'));
    assert.equal(pdf.match(/\/Type\s*\/Page\b/g).length, 2);
  }
});


const bifin25 = {equipment:'bifins', classification:{extraDolphin:false}, pool:25,
  distance:25, start:0, end:25, walls:{1:25}, finalAtWall:true, scissorMode:'downkicks'};

function downkickInput(downkicks, dolphin=0) {
  return {...bifin25, actions:{1:{downkicks,dolphin}}};
}

test('Odd and even bursts have identical FEI for the same completed downkicks', () => {
  for (const lang of ['en','zh']) {
    const odd = render(downkickInput([5,5,5,5]), lang);
    const even = render(downkickInput([4,4,4,4,4]), lang);
    const total = render(downkickInput(20), lang);
    assert.equal(numbers(odd), numbers(even));
    assert.equal(numbers(odd), numbers(total));
    assert.match(odd, /<td>20<\/td><td>10<\/td><td>0<\/td><td>10<\/td><td>2\.500<\/td>/);
    assert.match(odd, lang === 'en' ? /Downkicks.*Equivalent cycles/s : /小踢次数.*折算组数/s);
    const half = render(downkickInput([5,5,5]), lang);
    assert.match(half, /<td>15<\/td><td>7\.5<\/td><td>0<\/td><td>7\.5<\/td><td>3\.333<\/td>/);
    const lone = render(downkickInput(1), lang);
    assert.match(lone, /<td>1<\/td><td>0\.5<\/td><td>0<\/td><td>0\.5<\/td><td>50\.000<\/td>/);
  }
});
test('Cycle mode preserves previously supplied counts and labels', () => {
  const legacy = {...bifin25, scissorMode:undefined, actions:{1:{scissor:8,dolphin:0}}};
  const html=render(legacy);
  assert.match(html, /Scissor cycles/);
  assert.doesNotMatch(html, /<th>Downkicks<\/th>/);
  assert.match(html, /<td>8<\/td><td>0<\/td><td>8<\/td><td>3\.125<\/td>/);
  assert.equal(numbers(html), numbers(render({...legacy,scissorMode:'cycles'})));
});
test('Bifin DYN keeps completed dolphin cycles separate', () => {
  const html = render({...downkickInput(15,1), classification:{extraDolphin:true}});
  assert.match(html, /DYN<\/span>/);
  assert.match(html, /<td>15<\/td><td>7\.5<\/td><td>1<\/td><td>8\.5<\/td><td>2\.941<\/td>/);
});
test('Zero glides, missing counts and estimated combined counts retain their semantics', () => {
  const zero = render({...downkickInput(0), glideOnly:[1]});
  assert.match(zero, /Index count 1/);
  assert.match(zero, /<td>0<\/td><td>25\.000<\/td>/);
  const missing = render({...bifin25,actions:{}});
  assert.match(missing, /Actions —/);
  const grouped = render({...bifin25,distance:50,end:50,walls:{2:50},actions:{},
    actionGroups:[{from:1,to:2,counts:{downkicks:[5,5,5],dolphin:1}}]});
  assert.match(grouped, /<td>7\.5\*<\/td><td>3\.75\*<\/td><td>0\.5\*<\/td><td>4\.25\*<\/td>/);
  assert.match(grouped, /<td>15\*<\/td><td>7\.5\*<\/td><td>1\*<\/td><td>8\.5\*<\/td><td>5\.882\*<\/td>/);
});
test('Downkick input rejects fractional, negative, empty and ambiguous counts', () => {
  for (const n of [-1,1.5,[],[5,-1],[5,2.5], '5',null])
    assert.throws(()=>render(downkickInput(n)), /Expected a downkick/);
  assert.throws(()=>render({...bifin25,actions:{1:{downkicks:5,scissor:2,dolphin:0}}}), /Use downkicks/);
  assert.throws(()=>render({...downkickInput(5),scissorMode:'cycles'}), /Use downkicks/);
  assert.throws(()=>render({...dnf,scissorMode:'downkicks'}), /Invalid scissorMode/);
});
test('Contributor’s de-identified 200 m example: all eight estimated laps', () => {
  const data = {"equipment":"bifins","classification":{"extraDolphin":false,"turnUncertain":true},"pool":25,"distance":200,"finalAtWall":true,"estimatedLaps":[1,2,3,4,5,6,7,8],"start":0,"end":193.28,"walls":{"1":23.24,"2":46.6,"3":71.36,"4":95.04,"5":120.08,"6":144.04,"7":169.08,"8":192.16},"scissorMode":"downkicks","actions":{"1":{"downkicks":[5,5,5],"dolphin":0},"2":{"downkicks":[5,5,5],"dolphin":0},"3":{"downkicks":[5,5,5],"dolphin":0},"4":{"downkicks":[5,5,5,2],"dolphin":0},"5":{"downkicks":[5,7,5,3],"dolphin":0},"6":{"downkicks":[5,5,5,5],"dolphin":0},"7":{"downkicks":[5,5,5,5],"dolphin":0},"8":{"downkicks":[5,5,5,5,3],"dolphin":0}}};
  const en = render(data), zh = render(data,'zh');
  assert.equal(numbers(en),numbers(zh));
  assert.match(en, /<td>145\*<\/td><td>72\.5\*<\/td><td>0\*<\/td><td>72\.5\*<\/td><td>2\.855\*<\/td>/);
  assert.match(en, /Touch to surfacing 1\.1 s/);
  assert.match(en, /Turn technique unverified/);
  if (process.env.TEST_PDF) for (const lang of ['en','zh']) {
    const pdf=render(data,lang,'pdf').toString('latin1');
    assert.ok(pdf.startsWith('%PDF-'));
    assert.equal(pdf.match(/\/Type\s*\/Page\b/g).length,2);
  }
});
