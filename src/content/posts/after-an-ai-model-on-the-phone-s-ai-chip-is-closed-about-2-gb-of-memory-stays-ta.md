---
title: When an AI model on the phone's AI chip is closed, about 2 GB of memory stays in use for another second
description: I closed an AI model running on the phone's AI chip and watched the phone's memory. About 2 GB came back only a second later. I also found that Android's count of how much memory a program uses had stopped including the model at all.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [memory, NPU, Llama Bro]
sources:
  - docs/research/findings.md#f124
  - sdk/README.md#loading
derived:
  - { value: "2,111", from: "8149 - 6038" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, and the kit other apps can use to do the same. An AI model has to sit in the phone's memory while it runs. So an app that wants to start the next model needs to know how much memory is free. I found two things about measuring that, when the model runs on the phone's AI chip (the chip built for this kind of work).

The memory figures here are in MiB, short for mebibytes. A MiB is a unit of memory a little larger than a megabyte, and about a thousand of them make a gigabyte (GB), the unit a phone's memory is sold in.

## Android's count for one program stopped showing the model

Android can tell you how much memory one program on the phone is using. I loaded Qwen3.5 4B, one of the AI models you can download and run on a phone, onto the AI chip. (The 4B means it is made of four billion numbers.) I ran it with llama.cpp, the free, open-source program that does the work of running the model and that Llama Bro is built on. For this test I used llama.cpp's own ready-made program, not my app, and I tried an older version of it and a newer one.

With the older version, Android said the program was using 607 MiB. With the newer one, it said 76 MiB.

The model did not get smaller. The phone's free memory fell by about the same amount both times: 3,189 MiB with the older version and 3,023 MiB with the newer. What changed is where the model is kept. In the newer version it sits in a part of memory set aside for the AI chip, and Android's count for the program leaves that part out. The memory is still used. It is just not counted against the program.

So for a model on the AI chip, that per-program count no longer says what the model costs. The phone's total used memory does. My tests now read that instead.

## Closing the model does not free its memory at once

Llama Bro's kit has a command for closing a model that waits until the model is closed and only then says it is done. In a test on the phone, I closed Qwen3.5 4B with that command, then read the phone's total used memory every second.

- Before the model was loaded: 6,145 MiB.
- Right after the command said it was done: 8,149 MiB. Most of the model's memory was still in use.
- One second later: 6,038 MiB, and it stayed there for the next 29 seconds.

```sketch
kind: bars
alt: Used memory was 6,145 MiB before the model loaded, 8,149 MiB right after it was closed, and 6,038 MiB a second later.
caption: Qwen3.5 4B on the phone's AI chip, used memory of the whole phone, in MiB.
unit: MiB
bars:
  - { label: Before loading, value: 6145, tone: soft }
  - { label: Right after close, value: 8149, tone: warm }
  - { label: One second later, value: 6038, tone: soft }
```

That is 2,111 MiB, about 2 GB, still taken for about a second after the phone said the model was closed. Then the memory came back by itself, ending a little below where it began.

This is not a leak, the word engineers use for memory a program holds on to by mistake and never gives back. Here the memory does come back, and nothing needs to be done but wait. That makes it a different problem from the time [closing an AI model on Android gave back none of its memory](/blog/closing-an-ai-model-on-android-gave-back-none-of-its-memory/): there the memory stayed taken until a one-line change to my code made the app hand it back.

When one test ran straight after another, the earlier model's 2.2 GB was still in use when the next test began.

## Why it matters

An app that starts the next model straight away would see about 2 GB less free memory than there really is. Before Llama Bro starts a model, it checks that the model will fit in the free memory. It also uses the free memory to decide how long a conversation the model can keep in mind at once, because a longer conversation needs more memory. In that one second, both could come out smaller than the phone could really manage. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f124) has the details.

I have not yet decided whether the closing command should also wait out that second, until the memory is really back.

## What I did not test

This is one model, Qwen3.5 4B, on the AI chip. The readings after closing come from the phone's total used memory, read once a second, so I cannot say exactly when within that second the memory came back. I did not measure the phone's other chips that can run a model, its graphics chip and its main processor.

## The details, for engineers

Everything above is the whole story. This section is the exact names, for anyone who wants to check the work.

- **The per-program figure** is the process's PSS, read from `/proc/<pid>/smaps_rollup`, with free memory from `/proc/meminfo`. The program was upstream `llama-server` on the NPU, at build b12052 (607 MiB) and build b12352 (76 MiB). Since b12352 the weights live in DSP buffers that PSS does not attribute to the process.
- **Used memory** in the lifecycle tests is `ActivityManager`'s total minus available memory. `MemoryBudget` already reads available memory.
- **The closing command** is `closeAndJoin()`; `model.close()` returns at once. The readings after it were sampled every second for 30 s, at b12352.
- **What the free-memory dip can shrink** is `ContextSize.Auto`, which picks the context size (how many tokens, the pieces of words a model works in, a conversation can hold), and the fit check. The open question is whether `closeAndJoin()` should wait for the memory to settle on the NPU.
