# Report input

Run `node scripts/report.mjs input.json report.html`. The script computes the report from visual observations. It does not inspect video or count movements. Use video analysis first and enter only supported or explicitly estimated results.

```json
{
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
  "gaps": [{"start": 105, "end": 110, "description": "Feet obscured", "estimated": true}],
  "estimatedLaps": [3], "glideOnly": [], "finalAtWall": false
}
```

Start, end, and wall timestamps are absolute video seconds. For nonstandard pool lengths set `poolUserSpecified` true only when the user provides the length. Set `poolEstimated` when inferred. A 25/50 pool may also be user-provided.

For DNF use `equipment: "none"` and `pull`, `frog`, `push` counts per lap. For monofin use `equipment: "monofin"` and `dolphin`. For bifins use `scissor` and `dolphin`. `classification.extraDolphin` means a dolphin kick outside the permitted turn exception. If classification is uncertain, leave it unset and use `startUncertain` or `turnUncertain` as appropriate. For unknown equipment provide `project` only when known; do not guess.

Each lap must include every relevant action type for its count to be considered known. Omit an unobserved lap. `glideOnly` identifies laps confirmed to have no complete actions. Do not use it for missing video.

For a missing wall with combined observed actions, omit the two corresponding entries in `actions` and use `actionGroups: [{"from": 1, "to": 2, "counts": {"scissor": 21, "dolphin": 1}}]`. Counts are equally divided and marked as estimated, while the group totals are preserved. `estimatedLaps` marks other estimated counts. `gaps` records missing windows in the time basis stated by the analysis. The report treats the supplied timestamps as absolute video seconds in the log, and lap elapsed times as relative to start.

