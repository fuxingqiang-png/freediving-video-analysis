# Freediving Video Analysis

Analyze a pool freedive with a video-capable AI assistant. The skill covers DYN, DYNB and DNF. It guides the assistant through the footage, then turns its observations into a two-page report with lap splits, a speed and efficiency chart, action counts, video timestamps and scoring rules.

**Non-Chinese-speaking users receive the full report in English by default.** Chinese-speaking users receive a Chinese report. Ask for either language to override the default. If the language is unclear, the skill uses English. The choice applies to both pages, including chart labels, estimates and explanations.

**报告语言**　中文用户默认生成中文报告，非中文用户默认生成英文报告。可以明确指定中文或英文，两页报告使用同一语言。

## Use the skill

1. [Download the ZIP](https://github.com/fuxingqiang-png/freediving-video-analysis/archive/refs/heads/main.zip) and extract it. Rename the folder containing `SKILL.md` to `freediving-video-analysis`. Keep `assets`, `scripts` and `references` together.
2. Place the folder in your assistant's skills directory. If you use a different assistant, supply [SKILL.md](SKILL.md) as instructions and make the accompanying files available to its code runner.
3. Attach your recording and identify the lane if several athletes appear. Include the measured distance for a mid-pool finish. Pool detection assumes **25 m or 50 m**. Specify any other length.

> Use freediving-video-analysis on the second swimmer from the camera. The distance was 153 m. Give me the final PDF with every lap and mark any estimates.

> 请用 freediving-video-analysis 分析靠近镜头的第二位运动员。距离为 153 米，请生成英文 PDF 并注明估算项。

The assistant needs video or frame inspection capabilities. Image quality, camera coverage and the assistant's abilities affect accuracy. The bundled scripts calculate metrics from observations. They do not detect movements from video on their own. Keep recordings, athlete identities and working files private.

## Bifin counting update / 双蹼计数更新 (2026-12-31)

Thanks to [@hlxabcd](https://github.com/hlxabcd) for [issue #1](https://github.com/fuxingqiang-png/freediving-video-analysis/issues/1) and [PR #2](https://github.com/fuxingqiang-png/freediving-video-analysis/pull/2). New bifin video analyses count every completed alternating single-foot downkick as 0.5 scissor cycles, including the last kick before a glide. Use `scissorMode: "downkicks"` and `downkicks` per lap; old `scissor` inputs retain the existing cycle mode. Dolphin cycles remain separate. The reports distinguish the two modes. See [counting inputs](references/input.md#bifin-scissor-counting).

新分析默认按完成的单脚交替下踢次数折算，每下计 0.5 组，包括滑行前最后一下。5 + 5 + 5 下 = 7.5 组。既有 `scissor` 输入保持兼容，豚踢及其他项目规则不变。感谢 @hlxabcd 提出的建议与贡献。

## Try the report generator

Save this synthetic example as `analysis.json`. Timestamps use seconds on the original video clock. The last touch is two seconds before surfacing. Those seconds appear separately and count toward the full breath-hold time.

```json
{
  "equipment": "none",
  "pool": 50,
  "distance": 100,
  "start": 10,
  "end": 112,
  "walls": {"1": 60, "2": 110},
  "actions": {
    "1": {"pull": 8, "frog": 8, "push": 1},
    "2": {"pull": 9, "frog": 9, "push": 1}
  },
  "finalAtWall": true
}
```

Run these commands from the skill folder. HTML needs Node.js 18 or later and has no package dependencies.

```sh
node scripts/report.mjs analysis.json report.html
node scripts/report.mjs analysis.json report-zh.html --lang zh
```

For direct PDF export, use Python 3.9 or later with ReportLab installed. Set `PYTHON` to your interpreter path if needed.

```sh
python -m pip install reportlab
node scripts/report.mjs analysis.json report.pdf --lang en
node scripts/report.mjs analysis.json report-zh.pdf --lang zh
```

For Chinese PDFs the renderer uses Microsoft YaHei when available on Windows. Set `REPORT_FONT` to a compatible TrueType font file for other scripts or systems. If a Chinese font is unavailable, the built-in STSong fallback requires support from the PDF reader. You can also open the HTML in a browser and print to PDF.

## Language and data

The assistant selects the language from the user's preference or instructions and sets `language` in the input. For direct use, the renderer applies the following order.

1. `--lang en` or `--lang zh` on the command line
2. `"language": "en"` or `"language": "zh"` in the JSON
3. `userLanguage` as a language tag, such as `zh-Hant` for Chinese or `fr` for English output
4. English when no preference is present

Names are preserved. Provide free-text observations in the requested language or supply both translations as shown in the [input guide](references/input.md). Both languages use the same timing, counting and efficiency calculations.

Run `node --test scripts/report.test.mjs` to check the examples, language selection and calculations.
