---
title: How much bigger the app gets for each chip it can use, from 21.1 MB to 30.2 MB
description: A phone can run an AI model on its main processor, its graphics chip or its AI chip. Each extra one the app supports makes the app file bigger. Here is what each added, and what I have not yet tried to shrink.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [Android, NPU, GPU, Llama Bro]
sources:
  - docs/research/findings.md#f79
  - docs/research/findings.md#f230
  - docs/decisions.md#d38
derived:
  - { value: "4.0", from: "25.1 - 21.1" }
  - { value: "5.1", from: "30.2 - 25.1" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other Android apps can use, to run an AI model on the phone itself instead of on a company's computers. A phone has three chips that can do that work: the main processor (the CPU), the graphics chip (the GPU) and the chip built for AI (the NPU). Every app needs the code for the main processor. Each other chip it can use means carrying more code, so the app you download gets bigger. If you are building an app, or paying for one, that is the cost of the feature. These are the figures, in megabytes (MB), the unit an app's size is given in on a phone.

## What each chip adds

I made a small sample app three ways and measured the size of each finished app. All three were made the way an app is made for the store, with unused code trimmed out, and measured on 2026-11-07.

| Version of the sample app | Size of the app |
| --- | --: |
| Main processor only | 21.1 MB |
| Plus the graphics chip | 25.1 MB |
| Plus the graphics chip and the AI chip | 30.2 MB |

Working it out from those: the graphics chip added about 4.0 MB, and the AI chip added about 5.1 MB on top.

```sketch
kind: stack
alt: The full sample app is 30.2 MB. Of that, 21.1 MB is the app as it is with the main processor only, 4.0 MB is what the graphics chip adds and 5.1 MB is what the AI chip adds.
caption: The full sample app, 30.2 MB, made as for the store, 2026-11-07. The two smaller parts are worked out by subtraction.
unit: MB
parts:
  - { label: Main processor only, value: 21.1, tone: soft }
  - { label: Graphics chip, value: 4.0, tone: cool }
  - { label: AI chip, value: 5.1, tone: warm }
```

Most of the app is the part every version needs. The full record is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f79).

## Where the space goes

Most of the part every version needs is the code that runs the model. Main processors differ from phone to phone, and the biggest single item is seven copies of the code for the main processor, each made for a different kind of processor. My project's notes say that one copy for all of them would be slower on newer processors, but I have not measured by how much.

The AI chip's part is mostly five files, each 0.90 to 0.94 MB. Newer phones have newer versions of the AI chip, five versions in all here, and each needs its own file. A given phone has one version of the chip, so it needs one of the five. The graphics chip's part is a single piece of code of 3.93 MB.

One thing got smaller. Llama Bro used to include a ready-made add-on, 0.97 MB, for splitting the model's work so the main processor can do several parts at once. I tested the speed six times, and the typical result was the same with it or without it, so I removed it. The app no longer carries it, and an automatic check on my code fails if it ever comes back.

## What I have not tried yet

Two ways to make the app smaller are still untried, with the savings my project's notes estimate:

- **One copy of the main processor's code instead of seven:** about 5.9 MB, at a cost in speed on newer processors.
- **Only the AI chip file the phone needs:** about 3.7 MB, by having the app store, or a separate copy of the app for each kind of phone, deliver just that one file.

## What this does not say

These are sizes of the sample apps on one date. Other app makers do not download a finished app: they download a few files of Llama Bro's code to put into their own app. In December I measured those files, and four of them came out bigger than they had been in November. I did not look into why. I have not measured the sample apps again since, so the sizes above may have grown too.

## The details, for engineers

The story above is complete without this section.

- All sizes are release builds, stripped, arm64-v8a, measured on 2026-11-07. The sample app is `samples/minimal`, minified release APKs: `cpu` 21.1 MB, `gpu` 25.1 MB, `full` 30.2 MB. The APK stores the `.so` files uncompressed, so it is about the size of the native code, while the AARs are compressed.
- The seven CPU variants together take 6.83 MB. The AI chip's five files are Hexagon HTP skeletons for v73 to v85, shipped as assets.
- The removed add-on is OpenMP (`libomp.so`, 0.97 MB). Six rounds on the CPU gave the same median speed with and without it, and `check-aar.sh` fails if `libomp.so` returns. The [decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d38) has the reasoning.
- The untried saving of about 3.7 MB would come from Play feature delivery or per-device splits.
- The release AARs were measured again on 2026-12-06. The main one, `llamabro`, went from 8.44 MB to 9.8 MB, and the AI chip's, `llamabro-hexagon`, from 2.97 MB to 5.8 MB. The causes were not investigated.
