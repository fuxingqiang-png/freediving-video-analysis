---
name: freediving-video-analysis
description: Analyze dynamic pool freediving videos (DYN, DYNB, DNF). Use for event timing, lap splits, stroke and kick counts, efficiency, and two-page English or Chinese HTML and PDF reports.
---

# Freediving video analysis

## Choose the report language first

**Generate the complete report in English for non-Chinese-speaking users.** Use Chinese for users communicating in Chinese. Honor an explicit English or Chinese report request first, then the user's established language preference. Otherwise use the language of their own instructions, defaulting to English when unclear. Ignore names, nationality, filenames, quoted text and the language of the recording.

Set `language` to `en` or `zh` in the report input. Write the narrative, gap descriptions and any in-chat analysis in the selected language. Preserve proper names and measurements. Apply this choice to both pages, including the chart, uncertainty labels and rules. Do not ask the user to choose a language when the default is clear.

## Inspect the video

Use the lane or athlete the user specified. If several plausible targets remain, ask which to follow. Track that athlete across camera changes and exclude safety divers. Use the available video-understanding tool for overview, dense temporal inspection, and frame-level follow-up. Mark identity, timing, or video continuity as unverified when evidence is insufficient. Never infer action counts from a single still frame.

Read video metadata and sample overview frames. Inspect candidate transitions at native resolution and frame rate, comparing frames before and after each event. Record video timestamps, frame numbers, visibility, and whether each event is observed or estimated. Sampling alone does not establish exact contact.

Identify 25 m or 50 m pools from visual evidence, with uncertainty and manual confirmation if insufficient. The report must state that other pool lengths require the user to specify the length. Use the measured total distance supplied by the user for a partial last length. Treat filenames as clues rather than independent verification.

## Classification and actions

- DYN with monofin: one complete upward and downward kick is one cycle. Bifins with an impermissible dolphin kick are classified as DYN, including dolphin-only swims. Record scissor and dolphin cycles separately when wearing bifins.
- DYNB: bifins and alternating scissor kicks. One complete up/down cycle of one foot with the opposite alternating motion is one cycle. A single dolphin kick is permitted immediately following each turn push-off, with no intervening glide. No dolphin kick is permitted at the start. Count permitted dolphin kicks separately and include in the total. If start or turn footage is unclear, provisionally classify DYNB and mark uncertainty.
- DNF: no fins. Count a pull when both hands move from the front to the sides and rear; return is unnecessary. Count one frog kick for recovery, outward kick and closing. Count each push-off as 1.5 actions. Initial push-off belongs to lap 1 even before timing begins; later push-offs belong to the following lap.
- Exclude glides and unfinished actions. For scissor kicks, use the counting unit selected below. Assign actions crossing a touch to the following lap. If an entire lap is gliding, report actual zero and use one action for that lap's efficiency calculation and the total denominator.
- Record missing video intervals. Estimate missing counts using adjacent observations only when defensible and label estimates, including affected totals and coefficients. If an entire lap is missing, extrapolate from neighboring cadence when defensible. When a touch is missing but action totals over both lengths are visible, divide them equally, retain the actual group total, and mark per-lap counts estimated. Decimal estimates are valid.
- Efficiency for each lap is lap distance squared divided by lap time and the applicable action count. Overall efficiency uses total distance, total breath-hold time and the sum of applicable lap counts. It is a performance index, not measured metabolic efficiency.

### Comparing bifin kick rhythms

For new video analyses with bifins (DYNB or DYN), use `scissorMode: "downkicks"` by default to preserve every completed alternating downkick, including a lone downkick before a glide. For historical inputs or an explicit request to use complete cycles, retain `scissorMode: "cycles"` (the renderer default for backward compatibility). Do not infer downkicks from old rounded counts. Use the same counting mode across laps and comparisons. See [report input](references/input.md#bifin-scissor-counting) for the fields.

In downkick mode, follow the ankles relative to the hips. Count each completed downward stroke of either foot as the other rises. Keep the last completed stroke before a glide, turn or surfacing even when the opposite foot does not kick again. Exclude unfinished strokes, simply bringing the feet together, turn preparation and passive blade rebound. Record each lap’s nonnegative whole-number downkick total (or an array of whole-number counts for each burst). Sum before dividing by two; for example, 5 + 5 + 5 = 15 downkicks = 7.5 cycles. Do not round away a completed half cycle. Mark estimated counts and intervals explicitly. Let the renderer convert them to equivalent cycles. Count dolphin cycles separately as usual.

## Review difficult footage

- For bifin counting across odd-numbered kick bursts, consult [DYNB 200 m calibration](references/dynb200-odd-downkick-validation.md). Distinguish observed completed downkicks from an unfinished stroke and estimate only with supporting footage; the example counts are estimates, not a required rhythm.

- Follow the heel and ankle relative to the hip through each monofin reversal. Treat blade flex and surface reflections during long glides as passive. Check each push-off for an immediate first cycle. Do not assume pairs of kicks.
- For DNF, record separate pull and kick timelines. Find a clear mid-lap sequence and use each timeline's cadence to locate obscured movements for replay. Recheck the rhythm on each lap. One pull may have two kicks, one kick or none.
- Check for an independent frog kick with arms still extended and a short kick before surfacing. Count a small but complete propulsive extension and closure. Exclude turn tucks, the push itself, passive leg drift and a single-arm reach for the wall. Estimate only where evidence supports it and label the affected interval.

## Timing

- Start on the first frame of the official attempt with the entire head submerged. Exclude preparation dips.
- End each length when any body part first touches the opposite wall. The same instant starts the next length.
- End the dive when the mouth first emerges. Overall speed is total distance divided by time from start to mouth emergence.
- When finishing at the wall, show the final touch-to-mouth-emergence interval separately. Include it in total breath-hold time, while the last length ends at the touch.
- For a mid-pool finish, the last partial length ends when the mouth emerges.
- When an intermediate touch is unseen but surrounding endpoints are known, calculate their combined segment speed and show it for both lengths, clearly labeled as an estimate. Do not fabricate individual touch times.
- If timing, target identity, or edit continuity is unclear, preserve an unknown state and explain its impact.

Use `scripts/report.mjs` for arithmetic and the two-page HTML report. See `references/input.md` for the schema. Times are absolute video seconds. Unknown counts remain unknown; never enter zero merely because an action could not be seen. Record evidence, time windows, estimates, and classification uncertainty. Preserve source videos and athlete data privately.

## Deliver the report

Use the measured distance for a partial final lap. If the measurement is missing, report the reliable splits and request only the missing distance before finalizing the report. After a distance correction, recalculate the final split's speed and efficiency and the whole-dive metrics. Keep verified timestamps and counts unless the correction changes the lap boundaries.

Run `node scripts/report.mjs analysis.json report.pdf` from the skill directory for a PDF, or use `report.html` for browser viewing and printing. Check both pages before delivery. If the PDF renderer is unavailable, supply the localized HTML and indicate how to print it. Keep any edits or corrections in private working files.

Name a final report `NAME-PROJECT-DISTANCE-YYYY-MM-DD-HHmm.pdf`, for example `Demo-DNF-103-2026-06-01-1000.pdf`. Use metres as a number and local dive time. Use `XXX` for missing filename fields. Preserve the original recording and its extension. Rename or move it only on request.
