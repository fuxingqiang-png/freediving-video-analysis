# Freediving Video Analysis

A Codex skill for analyzing dynamic freediving videos, recording split times, and producing an HTML speed report.

The skill describes how an AI assistant can inspect video frames using available vision tools and FFmpeg. Its included Node.js script calculates the results from identified timestamps. Visual recognition depends on the capabilities of the assistant and the footage. There is no trained general-purpose event detection model in this repository.

## Install

Download or clone this repository and put the folder containing `SKILL.md` and `scripts/` into your Codex skills directory. Ask Codex to use `freediving-video-analysis` on a video.

Video inspection requires FFmpeg and an assistant capable of viewing extracted frames. Report generation requires Node.js. Keep athletes' videos private and obtain any permissions needed before sharing them.

## Generate a report from identified events

Create a JSON file containing timestamps in seconds relative to the video:

```json
{
  "project": "DNF",
  "pool": 50,
  "distance": 100,
  "start": 10,
  "end": 112,
  "walls": {"1": 60, "2": 110},
  "finalAtWall": true
}
```

Run `node scripts/report.mjs analysis.json report.html`, then open the report in a browser. The example includes two seconds between the last touch and mouth emergence.

