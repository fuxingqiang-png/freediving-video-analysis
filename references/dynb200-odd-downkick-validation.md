# DYNB 200 m calibration / 双蹼 200 米校准案例

## Evidence and limits / 证据来源与限制

- Source: contributor [@hlxabcd, PR #2](https://github.com/fuxingqiang-png/freediving-video-analysis/pull/2) and [Issue #1](https://github.com/fuxingqiang-png/freediving-video-analysis/issues/1), 2026-12-31. This uses only the contributor's publicly shared de-identified data.
- 25 m pool, 200 m, eight lengths; bifins. Classification is provisional DYNB because turns are not verified. Dolphin counts of zero are assumptions in the contributor's reproduction input, not confirmed observations.
- No original video or frame-level annotations were inspected for this calibration update. All action counts, timings and resulting efficiency values are contributor-provided observations or estimates, not independently athlete-confirmed measurements. In particular, occlusion, small movements, distant footage and turns limit accuracy. Use as a worked counting reference; never impose this swimmer's cadence on a new video.
- 来源为贡献者公开提交的匿名数据（PR #2），记录于 2026-12-31。此次未直接审阅原始录像，不将逐圈动作视为已独立验证的真值。转身动作不明确，暂列 DYNB；复算假设豚踢为 0。遇到遮挡、小幅踢动、远景或不清楚的转身，仍需逐帧检查并标记估算或未知。

## Lap data / 逐圈复算（all counts and FEI estimated / 动作与 FEI 均含估算）

Times are relative to the first full head submersion. Each lap ends at the first wall touch. The actual count unit is one completed alternating single-foot downkick (each worth 0.5 equivalent cycles). The legacy comparison discards the unmatched kick in each burst; it illustrates one possible prior counting practice, not a forced behavior of the old renderer.

| Lap / 圈 | Cumulative m / 距离 | Time range s / 时间段 | Split s / 用时 | Downkicks per burst / 分段下踢 | Downkicks / 下数 | Whole pairs per burst / 旧整组 | Equivalent cycles / 新折算组 | Old FEI | New FEI |
| ---: | ---: | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 25 | 0.00–23.24 | 23.24 | 5 + 5 + 5 | 15 | 6 | 7.5 | 4.482 | 3.586 |
| 2 | 50 | 23.24–46.60 | 23.36 | 5 + 5 + 5 | 15 | 6 | 7.5 | 4.459 | 3.567 |
| 3 | 75 | 46.60–71.36 | 24.76 | 5 + 5 + 5 | 15 | 6 | 7.5 | 4.207 | 3.366 |
| 4 | 100 | 71.36–95.04 | 23.68 | 5 + 5 + 5 + 2 | 17 | 7 | 8.5 | 3.771 | 3.105 |
| 5 | 125 | 95.04–120.08 | 25.04 | 5 + 7 + 5 + 3 | 20 | 8 | 10.0 | 3.120 | 2.496 |
| 6 | 150 | 120.08–144.04 | 23.96 | 5 + 5 + 5 + 5 | 20 | 8 | 10.0 | 3.261 | 2.609 |
| 7 | 175 | 144.04–169.08 | 25.04 | 5 + 5 + 5 + 5 | 20 | 8 | 10.0 | 3.120 | 2.496 |
| 8 | 200 | 169.08–192.16 | 23.08 | 5 + 5 + 5 + 5 + 3 | 23 | 9 | 11.5 | 3.009 | 2.355 |
| Total / 全程 | 200 | 0–193.28 | 193.28 | 30 bursts / 段 | 145 | 58 | 72.5 | 3.568 | 2.855 |

Last touch: 192.16 s. Mouth emergence: 193.28 s. Separate touch-to-surfacing interval: 1.12 s. Overall mean speed: 1.035 m/s. Total FEI uses the total breath-hold time, including the final 1.12 s. Total breath-hold time displayed as 3 min 13 s.

最后触壁 192.16 秒，嘴出水 193.28 秒，触壁至出水 1.12 秒单列并计入全程闭气时间。全程均速 1.035 米/秒。前 100 米触壁用时 95.04 秒，均速 1.052 米/秒。30 段连续打腿中 29 段为奇数下踢，26 段估计为 5 下；逐段舍去半组会漏计 29 下（20%），造成旧 FEI 相对折算结果高约 25%。

## Counting corrections / 计数修正规则

1. Follow the ankles/heels relative to the hips, using adjacent frames and the full leg motion. Each completed active downkick of either foot during alternating scissor kicking counts once; the other foot rises concurrently. Two completed downkicks = one equivalent cycle.
2. A completed unpaired downkick immediately before a glide, turn or surfacing counts as 0.5 cycles even if the other foot never completes another downkick. A genuinely unfinished downkick is excluded. Gliding, merely closing the feet, passive fin flex/rebound, and turn preparation add nothing.
3. Sum individual downkicks within each lap, then divide by two once. For 5 + 5 + 5, record 15 downkicks and 7.5 cycles. Do not round each burst or the lap total. Use the same mode for comparisons; preserve legacy `scissor` inputs.
4. Distinguish synchronized dolphin motion from alternating scissor kicks. Record permitted dolphin cycles separately and apply existing classification rules: only one immediate dolphin cycle after a turn push-off before any glide; none at the start. A disallowed dolphin kick classifies the bifin swim as DYN. A missing or obscured turn stays explicitly uncertain, provisionally DYNB. Do not infer zero dolphin kicks from absent footage.
5. Actions that cross wall contact and finish in the next lap belong to the next lap. Track the swimmer's actual cadence independently in each lap; use adjacent visible cadence to estimate obscured intervals only when defensible. Label the affected laps and totals as estimates. A confirmed glide-only lap has actual zero actions and uses one for FEI; missing data is not a glide-only lap.

实践时优先观察脚踝、脚后跟相对髋部的主动下踢。已完成的一下不能因下一只脚没有继续踢而舍去。先逐段独立标记，再全圈累计并除以 2；只将实际完成的交替下踢纳入剪刀踢次数。不要把并脚、蹼片回弹、转身准备或滑行当成踢腿。视频中动作节奏改变时重新判断；不可套用本案例的五下节奏或将估计结果当作确定答案。

## Regression checks / 回归核对

| 25 m in 25 s / 25 米用时 25 秒 | Downkicks | Equivalent cycles | FEI |
| --- | ---: | ---: | ---: |
| 5 + 5 + 5 + 5 | 20 | 10 | 2.500 |
| 4 + 4 + 4 + 4 + 4 | 20 | 10 | 2.500 |
| 5 + 5 + 5 | 15 | 7.5 | 3.333 |
| 1 | 1 | 0.5 | 50.000 |

The last example tests arithmetic only; it is not a training goal. FEI is a performance index, not a direct oxygen-use or breath-hold measurement.

## Reproducible report input / 可复算输入

Save only the JSON below as `analysis.json`. Render with `node scripts/report.mjs analysis.json report.pdf --lang zh` or `--lang en`. The supplied `estimatedLaps` are essential. Values are seconds measured from the video's official start (already normalized to 0 in this example).

```json
{
  "equipment": "bifins",
  "classification": {
    "extraDolphin": false,
    "turnUncertain": true
  },
  "pool": 25,
  "distance": 200,
  "finalAtWall": true,
  "estimatedLaps": [
    1,
    2,
    3,
    4,
    5,
    6,
    7,
    8
  ],
  "start": 0,
  "end": 193.28,
  "walls": {
    "1": 23.24,
    "2": 46.6,
    "3": 71.36,
    "4": 95.04,
    "5": 120.08,
    "6": 144.04,
    "7": 169.08,
    "8": 192.16
  },
  "scissorMode": "downkicks",
  "actions": {
    "1": {
      "downkicks": [
        5,
        5,
        5
      ],
      "dolphin": 0
    },
    "2": {
      "downkicks": [
        5,
        5,
        5
      ],
      "dolphin": 0
    },
    "3": {
      "downkicks": [
        5,
        5,
        5
      ],
      "dolphin": 0
    },
    "4": {
      "downkicks": [
        5,
        5,
        5,
        2
      ],
      "dolphin": 0
    },
    "5": {
      "downkicks": [
        5,
        7,
        5,
        3
      ],
      "dolphin": 0
    },
    "6": {
      "downkicks": [
        5,
        5,
        5,
        5
      ],
      "dolphin": 0
    },
    "7": {
      "downkicks": [
        5,
        5,
        5,
        5
      ],
      "dolphin": 0
    },
    "8": {
      "downkicks": [
        5,
        5,
        5,
        5,
        3
      ],
      "dolphin": 0
    }
  }
}
```
