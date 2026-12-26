---
title: "Piano Hero"
description: "Three octaves of lights that drop the notes of a piece toward the piano keys."
went: "Guitar Hero for a real piano. I wanted it to keep score too, and ran out of time."
image: "/images/projects/piano-hero/cover.jpg"
tags: ["Hardware", "Embedded", "Music"]
field: "#B8C4AA"
weight: 3
lede: "Guitar Hero for a real piano. Three LED panels sit on top of it and show new players (like me) which notes are coming, and for how long."
scripts: ["js/upright.js", "js/piano.js"]
object: "upright"
objectsway: true
objectalt: "An upright piano with three light panels on top, in dots of light, swaying."
photo: "/media/piano-lights.webp"
photow: 1000
photoh: 750
photoalt: "Three LED panels in a row on a workbench, every light on, glowing blue behind a clear cover."
---
I built it in fall 2024 as my final project for How to Make (Almost) Anything, a class at MIT. In the model below, the parts I printed and cut are drawn from my CAD files. The LED panels, the paper, the circuit board, the wires and the piano are modeled from photos.

{{< piano >}}

It has the same 96 by 16 lights, speed and colors as the real one. I picked panels with lights 6 mm apart because a white key is about 24 mm wide and a black one about 12. In the model, each note falls right above its key. A note takes about four seconds to fall. Yellow is the right hand. Cyan is the left hand, and the black keys of both.

{{< clip src="/media/piano-hero.mp4" poster="/media/piano-hero.webp" w="640" h="360" alt="The three panels on a workbench. Blocks of blue and pale green light fall down them, one row at a time." caption="The real one playing Für Elise, slowly. No sound. On camera the yellow looks pale green." >}}

The real one makes no sound of its own. Here your browser plays each note as it reaches the keys. The two lowest notes are below the three octaves, so you hear them but see no light.

## How it works

![Two panels side by side with every light on. On the left the lights are bright round dots, on the right soft squares.](/media/piano-grid.webp "The bare panel, left, and behind the grid and the paper, right.")

A small window on my computer opens a MIDI file, which holds the notes of a piece. It sets the speed and shows the range of the notes, so I know which octaves will be missing. Then it sends the piece over Wi-Fi, note by note, with the timing already worked out.

On the back of the panels is a Pico W, a small microcontroller, on a circuit board that I designed and milled. It looks up the columns of each note in a table. Every step, all the rows move down by one.

I bought the panels instead of making them. Each one is about 30 dollars and a piano has seven octaves, so I stopped at three. Their lights are 6 mm apart, so every key comes out close to a whole number of lights, and I already knew the type from my [spinning display](/projects/volumetric-display/). In front of them is a grid that I 3D printed, to make every light square, and vinyl transfer paper, to spread the light.

## What was hard

![A freshly milled copper circuit board in an open hand, with fine lines cut between two long rows of holes.](/media/piano-board.webp "The circuit board, milled and still empty.")

- **The side panels didn't fit** into the slots of the connectors I had 3D printed. I changed the drawing and cut them again.
- **The screen was full of glitches** the day after my first animation ran. One of the traces on my circuit board had lifted a little, and one signal to the panel came and went. I revised the board, with larger pads and more room for the traces at that connector.
- **My own driver took too long.** I had started to write one for the panels, but it needed more time than I planned, so I used the library from [Pimoroni](https://github.com/pimoroni/pimoroni-pico).

<div class="beside">

## What I didn't finish

![The three panels, dark, on top of an old wooden upright piano.](/media/piano-keys.webp "On a piano. I didn't get to film it playing there before winter break.")

I wanted sensors on all 88 keys, and a score for how well you play. I ran out of time. I had made three boards, one for each octave. Without the sensors, one of them runs all three panels.

</div>
