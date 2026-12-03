---
title: Technical R&D lab with 47 tests
date: 2026-12-01
endDate: 2026-12-02
tools:
  - Claude (Anthropic)
purposes:
  - Code assistance
  - Testing & analysis
  - Research assistance
pillars:
  - development
summary: In a night session from 1 to 2 December, Claude built a local lab with 47 technical tests (plasma detection, interaction, audio analysis, TouchDesigner scripts, communication, projection, reliability), a plasma ball simulator and a browser prototype of the whole installation.
related:
  - technical-rd-lab
  - detection-benchmark
limitations:
  - Nothing was tested with real hardware (no real plasma ball, camera, projector or TouchDesigner).
  - The plasma ball simulator was built by the AI itself, so methods that fit its assumptions automatically score well.
  - The TouchDesigner scripts were only tested against a mocked API, never run in the real TouchDesigner.
  - Performance was measured on a cloud server without GPU and says nothing about my MacBook.
  - Texts written before the measurements did not match the results (P02, P05, A02, P03) and were replaced by measured values.
  - Bugs found during the session (a negative frame time at start-up, confidence null read as 0) were fixed by the AI itself.
  - The timeline proposal for the 11 minutes is generated from the analysis; the artistic choices are mine to make.
origin: project-files
reviewNote: "Based on the lab's morning report and dev log in the project files. Add your own decisions and evaluation after the test moment."
---

Every test in the lab has an evidence level from 1 (concept described) to 6 (tested in the installation). No test is higher than level 4 (tested with simulation). The [Lab](../lab/) page shows all tests with their level.
