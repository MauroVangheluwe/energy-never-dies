---
title: "Detection benchmark: how to detect a touch on the plasma ball"
date: 2026-12-02
pillars:
  - development
themes:
  - Testing
  - Research
  - AI Usage
status: In Progress
summary: Nine detection methods compared on the same labelled, simulated camera frames. Simulation only; the real comparison follows on recordings of the real ball.
lang: en
origin: ai-draft
reviewNote: "Test P09 from the technical R&D lab, built and run by Claude (AI). The numbers are a real measurement on synthetic data. They say nothing yet about the real plasma ball. To be reviewed and repeated on real recordings."
ai:
  used: true
  tools:
    - Claude (Anthropic)
  entries:
    - technical-rd-lab
test:
  id: P09
  question: Which detection method scores objectively best on the same labelled images?
  objective: Choose the touch detection method based on measurements instead of gut feeling, and repeat the same measurement on real recordings after 4 December.
  evidenceLevel: 4
  equipment:
    - Lab server (Node)
    - Plasma ball simulator (synthetic frames, 160×120)
    - "Later: recordings of the real ball + labels from P10"
  setup: All methods get exactly the same frames. A touch counts as found (TP) when a detection overlaps the real touch (0.5 s margin). A detection without touch is a false alarm (FP), a missed touch is a FN. Precision, recall and F1 follow from that. Delay and computing time per frame are measured too.
  procedure:
    - Run 13 conditions × 2 scenarios of 120 s each through all methods.
    - Compute F1, false alarms while a hand approaches without touching, delay and computing time.
    - "After 4 December: load a video of the real ball and its labels, and run the same analysis."
  settings:
    - name: Conditions
      value: "13 (dark, camera noise, bright ambient light, projection flicker, auto exposure, visitors in the background, motion blur, low resolution, partly covered ball, glass reflection, weak concentration, no brightness increase, strong natural flicker)"
    - name: Duration
      value: 2 scenarios × 120 s per condition
    - name: Frame size
      value: 160 × 120
  measurements:
    - name: "Concentration (strongest sector)"
      value: F1 1.00 in all 13 conditions
      note: delay 250 ms, 0.051 ms/frame
    - name: "Concentration (resultant)"
      value: F1 0.65–1.00
      note: drops with motion blur (0.65) and low resolution (0.69)
    - name: "Brightness (mean)"
      value: F1 0.00 with projection flicker and auto exposure
      note: 1.00 in easy conditions
    - name: "Motion (frame difference)"
      value: F1 0.00 in all conditions
      note: detects presence, not touch
    - name: "Hand close (perfect simulated hand)"
      value: F1 0.93
      note: 3 false alarms per scenario while approaching
    - name: Total computing time
      value: 529 s
  results: "\"Strongest sector\" reaches F1 1.00 in all 13 conditions, also without brightness increase and with strong flicker. The resultant drops with blur and low resolution. Brightness fails with auto exposure and projection flicker. Motion never detects a touch. A hand close by gives false alarms while approaching. All image methods need less than 0.2 ms per frame at 160×120."
  conclusion: In simulation, energy concentration ("strongest sector") is the strongest candidate to detect a touch and its position without extra sensors.
  limitations: The simulator was built with the assumption that filaments gather around a finger, so methods that fit that assumption score well automatically. Hand tracking is not in the video benchmark (only the perfect simulated hand). Nothing tested on the real ball yet.
  nextSteps: Record the real ball on 4 December (rest, approaching, touching, releasing, several hands, with and without projection), label the recordings and run the same benchmark.
---

This is one of the 47 tests in the [technical R&D lab](../technical-rd-lab/). Full results per condition are in the lab (`results/benchmark-synthetic.md`).

> Synthetic data. These numbers compare methods under equal conditions in the simulation. They say nothing about the real plasma ball.
