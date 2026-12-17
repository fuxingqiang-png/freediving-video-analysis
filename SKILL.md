---
name: freediving-video-analysis
description: Analyze dynamic freediving videos for DYN, DYNB and DNF, with lap times, speeds, and an HTML report. Use when a user requests analysis of a freediving video or split times.
---

# Freediving video analysis

If multiple athletes are present, ask the user which athlete or lane to analyze. Track that athlete across camera changes and exclude safety divers. Use the available video-understanding tool for overview, dense temporal inspection, and frame-level follow-up. Mark identity, timing, or video continuity as unverified when evidence is insufficient. Never infer action counts from a single still frame.

Read video metadata and sample overview frames. Inspect candidate transitions at native resolution and frame rate, comparing frames before and after each event. Record video timestamps, frame numbers, visibility, and whether each event is observed or estimated. Sampling alone does not establish exact contact.

Identify 25 m or 50 m pools from visual evidence, with uncertainty and manual confirmation if insufficient. The report must state that other pool lengths require the user to specify the length. Use the measured total distance supplied by the user for a partial last length. Treat filenames as clues rather than independent verification.

## Classification and actions

- DYN with monofin: one complete upward and downward kick is one cycle. Bifins with an impermissible dolphin kick are classified as DYN, including dolphin-only swims. Record scissor and dolphin cycles separately when wearing bifins.
- DYNB: bifins and alternating scissor kicks. One complete up/down cycle of one foot with the opposite alternating motion is one cycle. A single dolphin kick is permitted immediately following each turn push-off, with no intervening glide. No dolphin kick is permitted at the start. Count permitted dolphin kicks separately and include in the total. If start or turn footage is unclear, provisionally classify DYNB and mark uncertainty.
- DNF: no fins. Count a pull when both hands move from the front to the sides and rear; return is unnecessary. Count one frog kick for recovery, outward kick and closing. Count each push-off as 1.5 actions. Initial push-off belongs to lap 1 even before timing begins; later push-offs belong to the following lap.
- Exclude glides and incomplete final cycles. Assign actions crossing a touch to the following lap. If an entire lap is gliding, report actual zero and use one action for that lap's efficiency calculation and the total denominator.
- Record missing video intervals. Estimate missing counts using adjacent observations only when defensible and label estimates, including affected totals and coefficients. If an entire lap is missing, extrapolate from neighboring cadence when defensible. When a touch is missing but action totals over both lengths are visible, divide them equally, retain the actual group total, and mark per-lap counts estimated. Decimal estimates are valid.
- Efficiency for each lap is lap distance squared divided by lap time and the applicable action count. Overall efficiency uses total distance, total breath-hold time and the sum of applicable lap counts. It is a performance index, not measured metabolic efficiency.

## Timing

- Start on the first frame of the official attempt with the entire head submerged. Exclude preparation dips.
- End each length when any body part first touches the opposite wall. The same instant starts the next length.
- End the dive when the mouth first emerges. Overall speed is total distance divided by time from start to mouth emergence.
- When finishing at the wall, show the final touch-to-mouth-emergence interval separately. Include it in total breath-hold time, while the last length ends at the touch.
- For a mid-pool finish, the last partial length ends when the mouth emerges.
- When an intermediate touch is unseen but surrounding endpoints are known, calculate their combined segment speed and show it for both lengths, clearly labeled as an estimate. Do not fabricate individual touch times.
- If timing, target identity, or edit continuity is unclear, preserve an unknown state and explain its impact.

Use `scripts/report.mjs` for arithmetic and the two-page HTML report. See `references/input.md` for the schema. Times are absolute video seconds. Unknown counts remain unknown; never enter zero merely because an action could not be seen. Record evidence, time windows, estimates, and classification uncertainty. Preserve source videos and athlete data privately.

