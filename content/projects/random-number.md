---
title: "Hardware Random Number Generator"
description: "A breadboard that makes truly random numbers from the noise of a transistor."
went: "Truly random numbers from the noise of a transistor. They came out not quite fair."
image: "/images/projects/random-number/cover.jpg"
tags: ["Analog", "Hardware", "ESP32"]
field: "#FAF9F6"
weight: 2
lede: "A hardware random number generator that uses avalanche noise from a transistor to generate truly random numbers from 0-7."
object: "digits"
objectshape: 2
objectsway: true
objectalt: "The latest number in dots of light, swaying."
photo: "/media/breadboard.webp"
photow: 1400
photoh: 1048
photoalt: "A breadboard buried in yellow, red and blue wires, with a small microcontroller board glowing above it."
numbers: "20031433727120571124621556333425753666672773321104300553053010000246140464451734022216116460441050143020644023546106701221441000145012014407105346433166210670050045772152045535111404126363434401770062376422207403425411334177036446202257004426104202243624016001212277715505721445741736522424633447716001510224522451112557345366576374613077467101115072453105031503012251451442766354236156745646561573712610013014226742520243002444210404100512060473050220011106507464700323314224171621114072113722467414701015743473504673301166022745711420647730371053656074362061266033130524507476606624340751260404106372662042254012564420034337631522260253106547440311165026666025012143625407611312042103332502535422622510355301370737175476322411330146672743256417430220516120762431027101251547517064755223660357400017014445175536554014540121000537341572744150355377461205430426714424477730265022666611625215327327246563103512715017761301570111437640640130605310766554753011667053645761073557504541157511261420116611344130162224404332067367406003513014750133140525701757643701157034321425021"
tally: [166, 162, 135, 115, 150, 117, 117, 111]
pdf: "/pdfs/62040_Final_Project.pdf"
pdftext: "Read the project report (PDF, 20 MB)"
---
I built it with Raul Barrera in spring 2025 for 6.2040, MIT's Analog Electronics Lab.

{{< press >}}

## How it works

Push a transistor past its breakdown voltage and it hisses: the current avalanches, at random. We amplified that hiss and squared it off, so at any moment it is either high or low.

One press starts four 555 timers. The first three each close a sample-and-hold circuit at a different moment, a fraction of a millisecond apart, and catch the noise high or low. Three catches make three bits, and a 74LS138 decodes them into a number from 0 to 7. The fourth timer runs longest and keeps that number for an ESP32 to write down.

## Truly random, not quite fair

{{< tally >}}

The noise is random, but the numbers lean toward 0, 1, 2 and 4, the ones with the fewest high bits. So the noise we sampled sat a little below the midpoint. A chi-square test gives 26.34, where a fair generator would stay under 14.07 in 19 tests out of 20. Our guess is that the sample-and-hold circuits pull the noise down. Next time I'd find out for sure, and add more bits.
