---
title: "Directional Speaker"
description: "A speaker that only the person it points at can hear."
went: "Only the person it points at can hear it. It needed a red wire."
image: "/images/projects/directional-speaker/cover.jpg"
tags: ["Hardware", "Audio", "ESP32"]
aliases: ["/projects/htmaa/"]
field: "#B8C4AA"
weight: 7
lede: "A speaker that only the person it points at can hear. It is sixteen ultrasonic transducers on a circuit board I designed."
object: "speakers"
objectsway: true
objectalt: "The board of sixteen round transducers in dots of light, swaying."
photo: "/media/board-table.webp"
photow: 1000
photoh: 1333
photoalt: "A copper circuit board with sixteen round ultrasonic transducers in a four by four grid, a driver chip and a tiny microcontroller. A short red wire runs from the chip to the microcontroller."
---
I made it in fall 2024 in How to Make (Almost) Anything, a class at MIT. [Every week is on my class site](https://fab.cba.mit.edu/classes/863.24/people/NathanielGFelleke/).

## How it works

{{< clip src="/media/speaker.mp4" poster="/media/speaker.webp" w="960" h="540" alt="A hand holds the board in front of the camera, turns it until it is seen from the side, and turns it back." caption="Turning it in front of the camera. I left out the sound: it plays a recording of whispers that isn't mine." >}}

High sounds spread out less than low ones, so they are easier to aim. These transducers play at 40 kHz, twice as high as people can hear. The sound I want you to hear rides on top of that, and comes back out when it hits a surface.

A small microcontroller, an ESP32-C3, makes the 40 kHz signal and varies the length of each pulse with the sound. A driver chip that runs on 24 volts makes it strong enough for the transducers.

<div class="beside">

## Carving the copper

![The back of the board: bare copper with rows of small holes. Around every other hole the copper is scraped away, with long scratches next to it.](/media/speaker-back.webp "The back, after carving.")

I had help with milling the board. After I had started putting it together, I realized that it had copper on both sides. On the back, all the pins were connected to each other.

So I carved the copper away around the pins by hand, and kept the rest as ground.

</div>

<div class="beside right">

## The red wire

![Close-up of the black driver chip and the microcontroller. A red wire goes from a corner pin of the chip to a pin of the microcontroller.](/media/speaker-wire.webp)

Then I found a mistake in my schematic. One pin of the driver chip went to ground, and it should have gone to 3.3 volts.

I cut that pin loose and ran a wire from it to the 3.3 volts of the microcontroller.

</div>

## What it whispers

The audio jack and one other part didn't arrive in time, so I planned to send it sound over Bluetooth. Then I found out that the ESP32-C3 can't do Bluetooth audio, only the original ESP32 can. There was no time to make another board.

So it plays about ten seconds of sound from its own memory, over and over. Halloween was around the corner, so I picked something spooky.

## Next time

I'm happy with it, and it is very much directional. But it is quiet, even at 24 volts. Next time I would like a phased array, more power and more transducers.
