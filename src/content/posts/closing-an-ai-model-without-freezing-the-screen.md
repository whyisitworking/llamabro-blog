---
title: Closing an AI model without freezing the screen
description: Getting an app's AI ready and closing an AI model can both keep the phone busy in the one place that answers taps and draws the screen, which freezes it. I timed both on one phone, moved the start-up out of the way, and checked that switching from one model to another never keeps both in the phone's memory at once.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [Android, memory, Llama Bro]
sources:
  - docs/research/findings.md#f48
  - docs/research/findings.md#f40
  - docs/research/findings.md#f58
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models, the part of a chatbot that writes its answers, on an Android phone itself, with nothing sent over the internet. It comes as a kit that other developers put inside their own apps. Every Android app has one worker, called the main thread, that answers your taps and draws the screen. It does one thing at a time, so if anything keeps it busy for long, the screen freezes and taps do nothing. So the question for a kit like this is how much work it gives that one worker.

## What I measured

Two jobs came up: getting the kit ready to run a model, and closing a model when the app is done with it.

Getting ready means two steps. First the kit's own code is copied into the app. Then the kit works out which of the phone's chips it can use (its main processor, its graphics chip, its AI chip) and which version of its code suits the main processor best. I timed this the first time the app ran after being fully closed, on my OnePlus 13. The times are in milliseconds, thousandths of a second. Copying in the code took 7.5 to 8.3 ms and the second step took 4.5 to 5.4 ms, about 13 ms in all.

Before measuring, I had set myself a limit: any job that stays with the main thread should take no more than 2 ms. That was my own choice, not an Android rule. 13 ms is well over it, so the kit no longer does this when an app first asks for it. It waits until the app first opens a model, or first asks which chips can run one, and then gets ready once, on a second worker in the background, so the main thread stays free for the screen.

Closing a model took the main thread 1.8 to 2.0 ms, measured while an answer was still appearing on the screen. Android has a checking mode for developers, called StrictMode, that warns about work on the main thread that should not be there, and it gave no warnings. The rest of the closing, shutting the model down, happens on a background worker.

## Closing is quick for the app, not for the memory

So the app gets control back at once, but the model is not gone yet, and neither is the memory it uses. If an app needs that memory back before it carries on, it can close the model a second way, which waits until the model has really shut down. While an answer was being written, that wait took 225 to 700 ms, under a second. Most of the wait is the model, busy writing, taking a moment to notice it has been told to stop.

Whether that memory really comes back is [a story of its own](/blog/closing-an-ai-model-on-android-gave-back-none-of-its-memory/). What I checked here is switching from one model to another. Opening the next model always waits until the last one has finished closing, so the phone never holds both at once. The figures are in MiB, a unit of memory very close to a megabyte. The first model took 5,545 MiB and the second 4,335 MiB, and the most memory the app ever used during the switch was 5,545 MiB: the size of the bigger model, not the two added together.

Those memory figures are out of date. The kit used to keep each model's file in memory twice: once as it was read from the phone's storage, and once rearranged into the form the program uses to run it. I have since changed how a model is opened so that only one copy stays, and the same switch now peaks at 3,443 MiB. [The notes have both](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f58). The point that holds is that the peak is one model, not two.

## What this does not show

Everything here was measured on one phone. The start-up timings come from three runs of a one-off test I did not keep, so they say nothing about a slower phone, where 13 ms could be more.

## The details, for engineers

The story above is complete without this section.

- **Start-up:** `loadLibrary` took 8.26, 7.46 and 7.84 ms, and the runtime's own init 4.51, 5.38 and 5.16 ms, run alone three times on the OnePlus 13 (CPH2649, SM8750). `LlamaBro.getInstance` runs no native code now. The first `loadModel` or `devices()`, which is now `suspend`, starts the runtime on `Dispatchers.IO`. A configuration conflict is reported from that call as `LlamaBroException.InvalidRequest`, where `getInstance` used to throw `IllegalStateException`.
- **Why it changed:** [an earlier finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f40) records that `Model.close()` used to block, up to about 1 s while a streaming request noticed the cancel, and that start-up ran on the calling thread, usually the main one.
- **Close:** `Model.close()` returns at once and the native shutdown runs in the background; `suspend fun closeAndJoin()` waits for it (225 to 700 ms during generation, mostly the cancel being noticed), and `loadModel` waits for pending closes. The test `closeOnMainThreadDoesNotBlock` measures 1.8 to 2.0 ms with StrictMode `detectAll` and no violations. `closeThenLoadNeverHoldsTwoModels` recorded the 5,545 MiB peak (A 5,545, B 4,335 MiB); with `--load-mode none` as the phone default, `LifecycleDeviceTest` gives 3,442 and 2,725 MiB and a switch peak of 3,443 MiB.

The [full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f48) has the rest.
