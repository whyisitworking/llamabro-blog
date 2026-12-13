---
title: "Three ways a phone can wait for its AI chip: keep checking, check then sleep, or sleep"
description: When a phone's AI chip does the work, the phone's main processor waits for each result. On my test phone, waiting by sleeping made the AI voice 37 to 40% slower than waiting by checking. Chat barely changed.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f220
  - research/ph/polling/results-2026-12-04.md
  - docs/decisions.md#d259
  - docs/decisions.md#d90
  - sdk/README.md#dependency-injection
derived:
  - { value: "37", from: "(1.83 - 1.15) / 1.83 * 100" }
  - { value: "40", from: "(1.82 - 1.10) / 1.82 * 100" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for running AI on an Android phone itself. With it you can chat with an AI, or have the phone read text out loud in an AI voice. On a phone like my OnePlus 13, that work can run on the phone's AI chip (engineers call it the NPU). While the AI chip works, the phone's main processor has to wait for each result. How it waits turns out to matter: one way made the voice much slower. This note compares three ways, on one phone.

## The three ways

Think of waiting for a parcel.

- **Always checking.** You stand at the door and look the whole time. You see the parcel the moment it arrives, but you do nothing else. Engineers call this polling.
- **Check, then sleep.** You stand at the door for up to 50 milliseconds, a twentieth of a second. If nothing has come, you go to sleep until the doorbell rings. This is how llama.cpp, the free, open-source program Llama Bro uses to run the AI, now waits unless told otherwise.
- **Sleep.** You go to sleep straight away and wait for the doorbell. This was how llama.cpp waited before.

Checking keeps the main processor busy the whole time. Sleeping lets it rest.

## What I measured

The voice first. I asked the phone to read out the same text once in each way of waiting, and then did the whole round again. I measured how fast the phone made the speech compared with how long the speech takes to play. A result of 1.81 means the phone made it 1.81 times as fast as it plays; anything above 1 means the phone stays ahead of the voice.

```sketch
kind: bars
alt: In the first round, always checking made speech at 1.83 times real time, check then sleep at 1.81 and sleeping at 1.15. In the second round, 1.82, 1.81 and 1.10.
caption: Speech on a OnePlus 13's AI chip, one request per mode in each of two rounds.
unit: times real time
bars:
  - { label: "Always checking, round 1", value: 1.83, tone: soft }
  - { label: "Always checking, round 2", value: 1.82, tone: soft }
  - { label: "Check, then sleep, round 1", value: 1.81, tone: soft }
  - { label: "Check, then sleep, round 2", value: 1.81, tone: soft }
  - { label: "Sleep, round 1", value: 1.15, tone: warm }
  - { label: "Sleep, round 2", value: 1.10, tone: warm }
```

Sleeping made the voice 37% slower than always checking in the first round, and 40% slower in the second. Checking first, then sleeping, kept nearly all of the speed of always checking in both rounds.

Chat was different. I had the phone answer one chat message after another for five minutes in each way of waiting, and did that twice. An AI writes its reply in small pieces of words, called tokens. With check-then-sleep and with always checking, the phone wrote about 16.6 of those pieces a second. When sleeping, it wrote 16.2. The reply came out at the same speed, near enough, whichever way the phone waited.

## What this does not say

- **That always checking is faster than check-then-sleep.** Each voice figure comes from reading the text once, and those two differ by a hundredth or two, which could be chance. The drop when sleeping showed in both rounds.
- **Anything about heat or battery.** In every way of waiting, five minutes of chat made the phone hot enough to slow itself down to cool off, so the chat speeds above are a hot phone's speeds. The phone got far too hot, so I do not run long tests like this on it any more. Because every way got just as hot, the test cannot say which one runs hotter. The phone also stayed plugged into its charger the whole time, so I did not measure its battery use.
- **Anything beyond one phone and one version.** This is a OnePlus 13 with one version of llama.cpp.

## What I did about it

In [an earlier post](/blog/three-fixes-made-my-phone-s-ai-voice-about-40-faster/) I stopped Llama Bro from always checking. Back then llama.cpp's own way was to sleep straight away, and always checking made the AI chip run hotter. That post's numbers came from a different setup, so they cannot be compared with these.

Now llama.cpp itself checks first, then sleeps, and Llama Bro simply leaves it that way. An app that uses Llama Bro can still switch on always checking, but on this version that made no difference I could measure, for the voice or for chat. The reasons are in [the decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d259).

## The details, for engineers

The note is complete without this section.

- Check-then-sleep has been llama.cpp's default since build b12979. Sleeping was its default at build b12653. These measurements are at b12979.
- Llama Bro's `npuPolling` option sets always checking. It is off by default, and when it is off Llama Bro sets nothing, so llama.cpp's check-then-sleep default applies. An app developer turns it on like this:

```kotlin
LlamaBroConfig { npuPolling = true }
```

- The earlier post measured speech with my own changes to llama.cpp, which have since moved to a side branch, so its numbers are not comparable to these.

The numbers are in [the full finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f220).
