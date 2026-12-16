---
title: Comparing TouchDesigner, Three.js & MadMapper
date: 2026-11-19
status: Published
pillars:
  - development
themes:
  - Research
  - Concept
summary: "Comparing three different tools to find the best technical approach for my installation. "
lang: en
origin: manual
---

After exploring different technical approaches, I decided to build my installation as a custom web application instead of relying on existing visual software.

I wanted more control over the visuals, resolution, interactions and projection setup.

The application runs locally in Chrome and uses a combination of technologies:

\- Visuals: WebGL with custom GLSL shaders.

\- Code: Vanilla JavaScript, HTML and CSS, without a framework.

\- Server: Vite running locally.

\- Audio analysis: Pre-calculated using Python and librosa.

\- Plasma ball detection: Webcam input through getUserMedia, with image analysis running in a Web Worker.

\- Phone interaction: MQTT using MQTT.js, with a separate phone interface hosted on GitHub Pages.

\- Projection: Custom code using the Window Management API to manage two projectors and mirror the output.

This approach gives me more flexibility over the final result and allows me to adapt the application to the specific requirements of the installation.

It also means I can combine audio analysis, webcam input, phone interaction and projection within one custom-built system.
