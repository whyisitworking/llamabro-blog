---
title: Android's test tool said my app took 89 MB of memory, but it was holding 23 MB
description: Android's standard tool for testing how fast and lean an app is said my app took 56 to 89 MB of the phone's memory (MB, megabytes, is the unit a phone's memory is counted in). The app itself was holding 10 to 23 MB. The gap was spare room Android sets aside, and it is a good reason to decide what a number means before you set a limit on it.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [testing, memory, methodology, Android]
sources:
  - docs/research/findings.md#f108
  - docs/testing.md#performance-budgets-perf
  - demo/benchmark/src/main/kotlin/com/suhel/llamabro/demo/benchmark/HeapSampler.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet, and it comes with a demo app anyone can install. Before I called the demo app finished, I set it limits it had to pass: how fast it opens, how smoothly a long chat scrolls, how much of the phone's memory it may use. This post is about the memory limit, and about which memory number it should be set on.

My claim is simple. A memory figure on a graph is not one thing. Before you put a limit on it, or tell a manager it is going up, decide what it is actually counting.

## Two numbers for the same app

Memory here is counted in megabytes, MB for short. A phone's memory, the kind apps use while they are open, is sold in gigabytes, and one gigabyte is about a thousand megabytes. So the figures below are small slices of a phone that has thousands of megabytes in all.

I tested on a OnePlus 13, with the same version of the demo app that people install, and repeated each test ten times. The test I care about here opens a chat of 300 messages and then writes an answer into it, a little at a time, at 60 pieces of words a second for 20 seconds. That is a fast, steady trickle of text onto the screen. The text came from a stand-in that imitates an AI model without being one, so the figures are the app's own, and the memory a real model takes is not in them.

Android has a standard tool for this kind of testing. It runs an app over and over and records how fast it is and how much memory it uses. For this test, its typical memory reading was somewhere between 56 and 89 MB. Within a single answer, the reading did not sit still. It climbed from 19 MB to somewhere between 50 and 75 MB, dropped back, and climbed again. Drawn as a graph, it looks like the teeth of a saw.

I also measured a second way. Every half second I asked the phone how much of that memory the app was actually holding. That figure stayed between 10 and 23 MB. In each of the ten runs I kept the highest figure the phone gave me, and the middle one of those ten was 21.2 MB.

So one reading put the app's typical figure as high as 89 MB, and the other said 23 MB at most. Neither was wrong. They were answering different questions.

## What the first number counts

An Android app keeps the information it is working with, such as the messages on screen, in a block of memory set aside for it. Android cleans that block up by itself every so often: it finds what the app no longer needs and frees the space.

Android does not keep that block at exactly the size of what the app is using. It reserves extra room on top, several times what is in use, so the app has space to grow into. While an answer streams in, the reserved room grows. After the next clean-up, it shrinks back. That rise and fall is the saw.

The test tool's figure is the size of the whole reserved block, spare room included. The phone's figure is what the app is holding inside it. The first is bigger and jumpier, and its jumps are not the app getting hungrier.

What settled it for me was the bottom of the saw. An app with a memory leak is one that keeps hold of things it no longer needs, so its memory use only grows the longer it runs. If the app were leaking, the low point of each tooth would creep upwards from one run to the next. It did not. All ten runs happened one after another without closing the app, so a leak would have had every chance to pile up, and the low point stayed the same for all of them. There was no leak, only Android's spare room.

## What I did about it

The limit is 64 MB. I decided on 11 November 2026 that it applies to what the app is holding, not to the reserved block. The app passes it at 21.2 MB. The test still reports the larger, reserved figure next to it, so nobody has to take my word for the difference. Had I put the limit on the larger figure, it would have measured how much spare room Android likes to keep, not how much the app needs.

## The strongest objection

The reserved room is memory too. The phone only has so much, and room Android has set aside for one app is room nothing else can use at that moment. If a person has many apps open, a number that swings between 19 MB and 75 MB is not nothing, and a limit on only the smaller figure could hide that.

I agree with the first half of this, and it is why the larger figure is still reported. What I do not have is a measurement of what the spare room costs in practice. When a phone runs short of memory, Android closes apps that are open in the background to make room. Whether this app's spare room ever plays a part in that, my records do not say, so I will not either. What I will say is that the two figures answer different questions, and each is a fair limit for its own question: how much does the app hold, and how much room does it ask the phone for. Put a limit on the second, read it as the first, and you end up hunting for a leak that is not there.

## What I would do again

Ask what a number is counting before it becomes a limit, and measure it a second way. Here the second way was a plain question to the phone, every half second, for the number I actually cared about. Then check that the bottom of the graph stays level across runs. A saw whose bottom rises is a leak. One whose bottom stays put is Android tidying up.

The same care applies to other measurements I make: a speed that does not say what it was timed over is as unclear as a memory figure that does not say what it counts. The [speed-number post](/blog/tokens-per-second-is-the-least-interesting-number/) makes the same argument about a different number.

Two limits on what I tested. This was one phone, with a stand-in for the model, so the memory a real model takes is a separate question that these figures say nothing about. And the full record, which also covers the other limits I checked, is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f108).

## The details, for engineers

Everything above is the whole story. This section gives the exact names and figures.

- **The tool.** Android's Macrobenchmark, run on the release build with the Baseline Profile, 10 iterations per journey. "Pieces of words" are tokens: the stream is 60 tokens a second for 20 s, from a fake engine swapped in through a benchmark container.
- **The first number.** Macrobenchmark's heap metric is the size of the Java heap that ART, Android's runtime, has set aside. The generational garbage collector keeps several times the live data as headroom. The metric's median was 56 MB to 89 MB, and it reached 139 MB at the end of the full suite.
- **The second number.** Heap Alloc, the "Dalvik Heap" row of `dumpsys meminfo` for the app, polled every 500 ms during each stream. The budget is the median of the ten runs' peaks: 21.2 MB against 64 MB.
- **No leak.** The ten runs share one process, and the baseline stayed flat across them.
