# Freediving Video Analysis

A Codex skill for analyzing dynamic freediving videos, recording split times, and producing an HTML speed report.

The skill guides an AI assistant through video inspection, pool and discipline identification, action counting, and uncertainty labeling. Its Node.js script calculates split times, action totals, efficiency indices, and a two-page HTML report from observations. Visual recognition depends on the assistant and footage. This repository does not contain a trained general-purpose event detection model.

## Install

Download or clone this repository and put the folder containing `SKILL.md` and `scripts/` into your Codex skills directory. Ask Codex to use `freediving-video-analysis` on a video.

Video inspection requires a capable video or image vision tool. Report generation requires Node.js. Keep athletes' videos private and obtain any permissions needed before sharing them.

## Generate a report from identified events

Create a JSON file containing timestamps in seconds relative to the video:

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

Run `node scripts/report.mjs analysis.json report.html`, then open the report in a browser. The example includes two seconds between the last touch and mouth emergence. See [input format](references/input.md) for DYN/DYNB, missing footage, and estimate fields.

