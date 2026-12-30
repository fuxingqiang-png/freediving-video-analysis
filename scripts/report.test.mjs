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
