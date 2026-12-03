---
title: TouchDesigner networks generated in a night session
date: 2026-11-27
tools:
  - Claude (Anthropic)
purposes:
  - Code assistance
  - Testing & analysis
  - Writing assistance
pillars:
  - development
summary: Claude built five TouchDesigner tests (audio analysis, particles, energy flow, virtual LED strip, show control) on my Mac with Python scripts, based on my listening notes, and wrote test notes for my blog.
related:
  - touchdesigner-first-tests
  - listening-to-breath
limitations:
  - Nothing was tested on real hardware (no projector, LEDs or speakers).
  - The cue values were a first guess based on my notes and still need tuning.
  - The onset threshold was tuned by eye, not "correct".
  - rhythm_density saturated at 1.0 in the second pass; the range was changed but must be re-checked.
  - TouchDesigner stuttered for a moment, probably because of the screenshots taken during the session.
  - The test notes were written by the AI in the first person and must be rewritten in my own words.
origin: project-files
reviewNote: "Based on the session log in the project files (energyneverdies2/docs). Add your own decisions and evaluation."
---

The AI generated the networks with Python scripts (rebuildable from the Textport), logged two full loops of Breath to CSV and calibrated the signals on that data. The data confirmed my listening notes (rhythm at 01:30, silence at 04:00, gong at 10:40), with one difference: the drum part starts around 05:20 in the data, not at 06:15.
