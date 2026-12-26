---
title: "FPGA 3Display"
description: "A spinning 64×64 LED panel that draws 3D shapes in the air in dots of light, run by an FPGA."
image: "/images/share.jpg"
field: "#B8C4AA"
weight: 1
top: "turntable"
lede: "A volumetric display: a flat LED panel spins on a motor, and an FPGA changes the picture as it turns. Your eye adds the slices up into one shape, floating in the frame."
photo: "/media/turn-full.webp"
photow: 1080
photoh: 1440
object: "shapes"
objectshape: 1
objectalt: "A TIE Fighter in dots of light, turning."
pdf: "/pdfs/FPGA-3Display.pdf"
pdftext: "Read the project report (PDF, 5.4 MB)"
---
I built it in fall 2024 with Liam Kronman and JT Markowitz, as our final project for 6.2050, MIT's Digital Systems Laboratory. We took much of our inspiration from James Brown's volumetric displays. He answered some of our questions before we started, and our setup is very similar to his.

## Why cameras miss it

A phone camera is quicker than your eye, so it catches the panel in the middle of a turn. Every frame of our clip shows one flat slice of a TIE Fighter. Above, those frames are sorted by angle. Move the slider and they add up the way they do when you stand in front of it.

![Liam Kronman and Nathaniel at a workbench in safety glasses, wiring the frame that holds the spinning panel.](/media/wiring.webp "Liam, left, and me, wiring the rig.")

## My part

I wrote the driver for the panel, `hub75_output.sv`, and the module that feeds it, `rot_frame_buffer_to_hub75.sv`. I also joined everyone's modules together, stabilized the spinning rig, and wired the slip ring that carries power to it.

An LED on this panel is only ever on or off. To get shades, the driver writes each column three times and holds it longer for the bits that count more. That is Binary Code Modulation: three writes, where ordinary dimming (PWM) would need eight.

## From beam to light

1. **Where is the panel?** An infrared sensor rides on the panel, and once a turn it passes through a beam from the frame. `detect_to_theta.sv` times the gap and splits the turn into 1,024 steps.
2. **What belongs there?** `rot_frame_buffer.sv` looks up the slice of the shape for that step.
3. **Which columns?** `rot_frame_buffer_to_hub75.sv` sorts it into the left and right halves of the panel.
4. **Light.** `hub75_output.sv` sends the colors out and switches the columns on.

Shapes start as ordinary `.OBJ` files. A script turns each one into a 64×64×64 grid of points. A table worked out in advance, `cartesian_to_cylindrical.sv`, turns grid positions into angles and distances from the axis, because that math is painful to do in hardware.

![The display running, seen from close up: a TIE Fighter in dots of light above the metal frame.](/media/ship.webp "Up close, in a single photo.")

## The rig

A 3D-printed mount holds the panel, the FPGA and the slip ring on the motor shaft, with washers and nuts as counterweights. The frame is aluminum extrusion. The FPGA is a CMOD A7, picked because it is small enough to ride along and starts up without a computer.

## What it drew

First spheres, cubes and hemispheres. Then the Stanford Bunny, a TIE Fighter, Darth Vader's helmet, MIT's Great Dome, a skull, the display's own frame, and a ball bouncing around inside a box. We wanted 3D Pong too, but the slip ring had no wires left for the controls.

Here are six of them again, from the files in [our code](https://github.com/liamkronman/FPGA-3Display). The skull is rebuilt from its points, because the file the chip read isn't there. The drone, the camera, the speakers, the teapot, the numbers and 3D Pong never ran on the real display. They only exist on this site.

The teapot is one I designed and 3D-printed for a class: an assassin's teapot, which pours two different liquids from one spout. A wall inside keeps them apart, and which one comes out depends on which of the two vent holes in the handle you cover.

Each turn is 1,024 thin columns of light, and each column sits at its own distance from the middle. Slow it down to see the panel lay them out one by one. Machine shows the rig that does it: the frame and the mount come from our CAD files, the rest is modelled from the report and photos.

{{< spin >}}

Getting the spinning hardware and the frame timing to agree was the hardest part, and the most rewarding.
