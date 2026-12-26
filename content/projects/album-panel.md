---
title: "Album Art Panel"
description: "A C++ program that looks up what is playing on Spotify and redraws the album cover for a panel of 128×128 LEDs."
went: "Redraws the cover of the song I’m playing for a panel of LEDs. It isn’t finished."
image: "/images/projects/album-panel/cover.jpg"
tags: ["C++", "LED panel", "Dithering"]
field: "#B8C4AA"
weight: 5
top: "panel"
lede: "It looks up what I’m playing on Spotify and redraws the album cover for a panel of 128×128 LEDs, in a small set of colors. Try it on a picture."
photo: "/media/panel.webp"
photow: 1024
photoh: 1024
photoalt: "The Golden Gate Bridge at dusk, drawn in round LEDs."
---
I wrote it in C++ in July 2025. The panel above goes through the same steps in your browser: the same resize, the same palettes, the same dithering. My film photos stand in for the album covers, cropped to a square. They take turns, ten seconds each, until you press something.

## How it redraws a cover

1. **Ask.** Every ten seconds it asks Spotify what is playing. If nothing is, it takes the last song.
2. **Shrink.** The cover is 640×640 pixels and the panel has 128×128 LEDs. OpenCV resizes it with a Lanczos filter. Because 640 is exactly five times 128, that comes down to keeping the middle pixel of every 5×5 block.
3. **Match.** Each LED gets the nearest color in the palette. Nearest is measured in Luv, a way of writing colors down so that the distance between two of them is close to how different they look.
4. **Spread the error.** The nearest color is still a bit off. Whatever is off is handed on to the four neighbors that haven't been drawn yet: 7/16 to the right, and 3/16, 5/16 and 1/16 to the row below. This is Floyd–Steinberg dithering. Turn it off above and the sky breaks into bands.

## The palettes

They are other people's, from [Lospec](https://lospec.com/palette-list). Apollo is by AdamCYounis, Lost Century by CopheeMoth, Moor64 by Glowberry, SLSO8 by Luis Miguel Maldonado and The Perfect Palette 2.0 by Alessio Benvenuto. Ink is by AprilSundae, and PICO-8 is the palette of Lexaloffle's PICO-8 console.

The program serves a small web page for picking one, along with the dithering and the resize. A switch there keeps the current cover up instead of following the music.

## What's missing

It isn't finished. The settings are for two 128×64 panels stacked into a square, driven by a Raspberry Pi. I started on the code to light them, but it still has errors, and the newest version of the program doesn't compile. The version before it saves the finished picture as a file.

The web page also has a canvas for drawing straight onto the LEDs. It doesn't reach them yet either.
