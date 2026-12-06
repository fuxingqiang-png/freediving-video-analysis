---
name: freediving-video-analysis
description: Analyze dynamic freediving videos for DYN, DYNB and DNF, with lap times, speeds, and an HTML report. Use when a user requests analysis of a freediving video or split times.
---

# Freediving video analysis

Identify the intended athlete and lane from user instructions. Track that athlete across camera changes and exclude safety divers. Inspect the video using available vision tools and FFmpeg. Mark identity, timing, or video continuity as unverified when evidence is insufficient.

Read video metadata and sample overview frames. Inspect candidate transitions at native resolution and frame rate, comparing frames before and after each event. Record video timestamps, frame numbers, visibility, and whether each event is observed or estimated. Sampling alone does not establish exact contact.

Classify DYN for monofin, DYNB for bifins, and DNF for no fins only if visually supported or user-supplied. Establish pool length from reliable evidence or ask. Use the measured total distance supplied by the user for a partial last length. Treat filenames as clues rather than independent verification.

## Timing

- Start on the first frame of the official attempt with the entire head submerged. Exclude preparation dips.
- End each length when any body part first touches the opposite wall. The same instant starts the next length.
- End the dive when the mouth first emerges. Overall speed is total distance divided by time from start to mouth emergence.
- When finishing at the wall, show the final touch-to-mouth-emergence interval separately. Include it in total breath-hold time, while the last length ends at the touch.
- For a mid-pool finish, the last partial length ends when the mouth emerges.
- When an intermediate touch is unseen but surrounding endpoints are known, calculate their combined segment speed and show it for both lengths, clearly labeled as an estimate. Do not fabricate individual touch times.
- If timing, target identity, or edit continuity is unclear, preserve an unknown state and explain its impact.

Use `scripts/report.mjs` for arithmetic and the HTML report. Give it a JSON file with `start`, `end`, `pool`, `distance`, `project`, `walls`, and `finalAtWall`. Times are absolute video seconds. `walls` maps completed length numbers to timestamps. `finalAtWall` applies only to an exact pool multiple. Preserve source videos and athlete data privately.

