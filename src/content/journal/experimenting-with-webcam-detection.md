---
title: Experimenting with Webcam Detection
status: Published
pillars:
  - development
themes:
  - Prototyping
  - Testing
summary: "Experimenting with different webcam detection methods to recognise when someone touches the plasma ball. "
lang: en
origin: manual
date: 2026-12-03
milestone: Technical test moment
---

One of the technical challenges was finding a way to detect when someone interacted with the plasma ball.

My main approach was to look at the difference in light inside a specific mask in the webcam image. When someone touched the plasma ball, the light inside this area changed. I wanted to use that difference to recognise the interaction.

To make this work, the camera had to be calibrated each time. This allowed me to establish a baseline and show the changes in light on a graph.

I also experimented with several other detection methods to see which approach would work best.

This process involved a lot of testing and comparing different results. The goal was to find a reliable way to translate a physical interaction into a signal that could influence the projected visuals.
