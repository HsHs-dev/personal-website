---
title: Four doors, one canvas
kind: note
stage: evergreen
topics: [Making]
planted: 2026-11-30
summary: How four little doors share one scene and still work from a keyboard.
---

## One entrance

The four door models live in the same Three.js scene. One canvas draws their shadows and materials together. A single scene also lets the camera move toward the chosen door without switching renderers.

## Two ways through

Each door has an HTML control. The canvas and the control both select the same destination. When WebGL is unavailable, the controls still open the rooms. The Rooms menu offers ordinary links for anyone who wants to go straight there.

## A quieter arrival

With reduced motion enabled, the entrance skips the camera journey. The destination has its own URL, so a shared link opens the room directly.
