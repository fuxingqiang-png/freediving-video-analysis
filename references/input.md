# Report input

Run `node scripts/report.mjs input.json report.html` or `node scripts/report.mjs input.json report.pdf`. The script computes the report from visual observations. It does not inspect video or count movements. Use video analysis first and enter only supported or explicitly estimated results.

## Report language

Choose the language from the user's own instructions and preferences. Produce an English report for non-Chinese speakers and a Chinese report for Chinese speakers. An explicit request for English or Chinese takes precedence. Always set `language` in AI-generated input. Set `language` to `"en"` or `"zh"` to choose directly, or supply `userLanguage` as a language tag such as `"zh-Hant"`, `"en-GB"` or `"fr"`. Chinese tags select Chinese and other tags select English. Unspecified language defaults to English. The optional CLI override `--lang en` or `--lang zh` takes precedence over both fields.

Write free text such as gap descriptions in the target language. Alternatively supply a bilingual object such as `{"en":"Feet obscured","zh":"脚部被遮挡"}` for a gap description. The renderer preserves names and plain user text verbatim. It does not translate arbitrary input.

## Example

```json
{
  "language": "en",
  "athlete": "Example", "date": "2026-06-01", "time": "10:00",
  "start": 5, "end": 219, "pool": 50, "distance": 243,
  "equipment": "bifins", "classification": {"extraDolphin": false},
  "walls": {"1": 47, "2": 90, "3": 134, "4": 179},
  "actions": {
    "1": {"scissor": 16, "dolphin": 0},
    "2": {"scissor": 17, "dolphin": 1},
    "3": {"scissor": 18, "dolphin": 1},
    "4": {"scissor": 19, "dolphin": 1},
    "5": {"scissor": 17, "dolphin": 1}
  },
  "gaps": [{"start": 105, "end": 110, "description": {"en":"Feet obscured","zh":"脚部被遮挡"}, "estimated": true}],
  "estimatedLaps": [3], "glideOnly": [], "finalAtWall": false
}
```

Start, end, and wall timestamps are absolute video seconds. For nonstandard pool lengths set `poolUserSpecified` true only when the user provides the length. Set `poolEstimated` when inferred. A 25/50 pool may also be user-provided.

For DNF use `equipment: "none"` and `pull`, `frog`, `push` counts per lap. For monofin use `equipment: "monofin"` and `dolphin`. For bifins include `dolphin` and the [selected scissor count](#bifin-scissor-counting). `classification.extraDolphin` means a dolphin kick outside the permitted turn exception. If classification is uncertain, leave it unset and use `startUncertain` or `turnUncertain` as appropriate. For unknown equipment provide `project` only when known. Do not guess.

Each lap must include every relevant action type for its count to be considered known. Omit an unobserved lap. `glideOnly` identifies laps confirmed to have no complete actions. Do not use it for missing video.

For a missing wall with combined observed actions, omit the two corresponding entries in `actions` and use `actionGroups: [{"from": 1, "to": 2, "counts": {"scissor": 21, "dolphin": 1}}]`. Counts are equally divided and marked as estimated, while the group totals are preserved. `estimatedLaps` marks other estimated counts. `gaps` records missing windows in the time basis stated by the analysis. The report treats the supplied timestamps as absolute video seconds in the log, and lap elapsed times as relative to start.

## Bifin scissor counting

Choose one top-level `scissorMode` for the entire report. Use `downkicks` for new bifin video analyses; existing inputs without a mode continue to use `cycles`. For comparisons use the same mode and avoid comparing older rounded counts directly with equivalent cycles. The same fields apply to each lap in `actions` and to combined observations in `actionGroups[].counts`.

| Mode | Scissor input | How the report counts it |
| --- | --- | --- |
| `"cycles"` (default) | `scissor` | Use the supplied cycle count unchanged. |
| `"downkicks"` | `downkicks` | Supply the total number of completed single-foot downkicks or a nonempty array of counts for successive bursts between glides. Each count must be a nonnegative integer. |

In downkick mode the renderer sums the counts before dividing by two. The table shows both downkicks and equivalent cycles. Only the equivalent cycles and the separate `dolphin` count contribute to the action total. A half cycle alone does not imply an estimate. Mark uncertain observations with `estimatedLaps` as usual. Supply only the scissor input for the chosen mode. For example, `{"downkicks":[5,5,5],"dolphin":0}` gives 15 downkicks and 7.5 equivalent cycles. With 25 m in 25 s, the FEI is 3.333. Four bursts of five and five bursts of four each give 20 downkicks, 10 cycles and FEI 2.500 over that same distance and time.
