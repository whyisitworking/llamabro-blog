---
title: Starting an AI model on a phone's graphics chip takes about a minute the first time, then 16 seconds
description: The first time I started an AI model on my phone's graphics chip, it took over a minute. The next two starts took 15 to 17 seconds. Why the first one is slow, where the phone keeps the result, and when the slow start comes back.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [GPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f65
  - docs/research/findings.md#f63
  - docs/research/findings.md#f71
  - docs/research/findings.md#f75
  - research/p2/opencl-speed/results.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, and the kit other apps can use to do the same. A phone has more than one chip that can run a model, and one of them is the graphics chip, the GPU. Before a model can answer anything, it has to be started: read from its file and made ready on the chip. On the graphics chip, the first start took more than a minute, and the ones after it took about a quarter of that. This note says how long, why, and when the long wait comes back.

## The wait

I used Qwen3.5 4B, one of the AI models you can download and run on a phone. An AI model is a very long list of numbers, and this one has four billion of them. I started it on the graphics chip of a OnePlus 13, in a test version of Llama Bro that had just been put on the phone. The first start took 65.6 seconds. Then I started it twice more, each time after a fresh start of the app. Those two took 16.7 and 15.2 seconds.

```sketch
kind: bars
alt: The first load on the graphics chip took 65.6 seconds. The next two took 16.7 and 15.2 seconds.
caption: Qwen3.5 4B on a OnePlus 13's graphics chip, in a freshly installed test app. Each later load was a new start of the app.
unit: seconds
bars:
  - { label: First load, value: 65.6, tone: warm }
  - { label: Second load, value: 16.7, tone: soft }
  - { label: Third load, value: 15.2, tone: soft }
```

An earlier test, outside any app, showed the same thing: 58.9 seconds the first time, and 17.9 to 18.9 seconds after that. One phone, one model, so read it as what happened to me, not as a rule.

## Why the first one is slow

The program that runs the model is llama.cpp, a free, open-source program that Llama Bro is built on. To use the graphics chip, it brings along a set of small programs for the chip to run. The chip cannot run them as they come. The first time, llama.cpp has to translate them into instructions this particular chip understands, a step called compiling. That is where the minute goes. llama.cpp then saves the translated programs as files on the phone, so the next start can skip the work.

When I first saw the slow start, in the earlier test, I only wrote down compiling as the most likely cause. Later I found the saved files on the phone, and from then on I wrote it down as the cause.

The files go in the app's cache folder. That is a place Android sets aside for data an app can make again if it is deleted. The files take up 7.7 MB, or megabytes; a thousand megabytes make a gigabyte, the unit a phone's storage is sold in. Two things follow:

- **The slow start happens once each time the app is installed.** Later starts find the files already there.
- **It happens again if Android clears the app's cache.** After that, the next start is a first start again.

llama.cpp can be told to keep the files somewhere else. I left them where they are, because the cache folder is meant for exactly this kind of data.

## One thing the speed does not show

Fast is not the same as right. When I timed these starts, Qwen3.5 4B gave wrong answers on this phone's graphics chip: it replied to every question with a row of eights, "8888888", instead of words. I found the cause later. It was one of llama.cpp's small programs for the graphics chip, which works out one kind of calculation wrongly on this phone. Llama Bro now tells llama.cpp not to use it, which fixed the answers. I wrote about that in [the graphics chip answering every question with a row of eights](/blog/the-phone-s-graphics-chip-answered-every-question-with-8888888/).

## The details, for engineers

The story above is complete without this. The record is [F65](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f65).

- **What is cached.** ggml-opencl compiles its kernels and writes the binaries itself, in `ggml-opencl/cl-program-cache.cpp`, under the temp directory. In an Android app that directory is the app's cache directory. The earlier speed test's record called this the most likely cause; F65 states it, with the cache found on the phone (`run-as … find cache`).
- **Where.** `cache/llama.cpp/cl-cache/*.clbin`, 7.7 MB in all.
- **Moving it.** `GGML_OPENCL_KERNEL_CACHE_DIR`. The default stays.
- **The three loads** used the SDK's `DevicePolicy.Only(Gpu)` in a device test, each in a new process, on 2026-11-05.
- **The command-line run** used upstream llama-server with `-dev GPUOpenCL -ngl 99`, a 668-token prompt and three rounds, on a phone warming from heat status 1 to 3.
- **The wrong answers.** These loads predate the fix for the Q4_K cooperative-K DP4A kernel; the SDK now sets `GGML_OPENCL_COOPK_DP4A=0`.
