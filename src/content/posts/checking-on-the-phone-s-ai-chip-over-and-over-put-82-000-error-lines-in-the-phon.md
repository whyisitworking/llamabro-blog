---
title: Checking on the phone's AI chip over and over put 82,000 error lines in the phone's log in four seconds
description: A setting that made the phone's AI chip faster also made the phone write down an error every time it checked on the chip and found it still busy. The flood pushed my app's own messages out of the phone's log. A small change stopped it and cost no speed.
pubDate: 2026-12-15
type: note
tags: [NPU, Android, llama.cpp]
sources:
  - docs/research/findings.md#f162
  - docs/decisions.md#d86
  - docs/decisions.md#d90
  - docs/decisions.md#d259
  - sdk/native/patches/README.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. Many phones have a chip built for AI, and Llama Bro can hand a model to it instead of running it on the phone's main processor. This post is about one setting for that AI chip. It made things faster, and it also filled the phone's list of app messages with tens of thousands of false errors, so the messages my app wrote got thrown away.

## What the setting does

When the AI chip is working, the main processor has to find out when it is done. It can go to sleep and be woken up, or it can keep asking "finished yet?" over and over. Engineers call the second way polling. Asking all the time keeps the processor awake and quick to react, so with polling on, the AI ran faster, both when chatting and when reading text aloud (Llama Bro can also have a model read text out loud).

## What went wrong

Between my app and the AI chip sits a piece of software from Qualcomm, the company that makes the chip. Every time the main processor asked and the chip had nothing ready yet, that software wrote an error line to the phone's log.

The log is a running list of short messages that apps and the phone itself write while they work. People who build apps read it to see what their app is doing. My automatic tests read it too.

Nothing was actually wrong. "Not ready yet" is not a failure, but it was written down as one. Because Qualcomm's software runs inside my app, the phone counted every one of those lines as written by my app. With polling on, while a model was being got ready on the chip, 82,076 of them went into the log under my app's name in about 4 seconds. That was on a OnePlus 13 phone, with my test app in the same form people would install, opened fresh.

To stop one app from flooding the log, the phone throws away messages from an app that writes too many too quickly. So it threw away my app's real messages as well. The one my test was waiting for, the line saying the model was ready, never appeared, and the test failed. While the chip was not working, nothing was written.

## The fix

The original llama.cpp, the free, open-source program that does the work of running the model and that Llama Bro is built on, already had a quieter way to ask. It asks "is there an answer yet?" in a way that gets a plain "not yet" back, with nothing written to the log. But it did that only on Windows computers. I made it do the same on Android, with one small change to llama.cpp's code. After that, the log got one ordinary line each time my app set up its link to the chip, and nothing more.

## It cost no speed

To check the change did not slow anything down, I had the phone read a 55-word text aloud, 19.84 seconds of speech, with polling on and the log emptied before each run. Speed here is measured against how long the speech takes to play: 2 times means the phone made the speech twice as fast as it takes to listen to.

| | Speed | Error lines left in the log |
| --- | --: | --: |
| Without the fix | 2.26 times | 2,900, after the phone had thrown messages away 10 times |
| With the fix, run 1 | 2.27 times | none |
| With the fix, run 2 | 2.26 times | none |

With and without the fix, the speed was the same. Those runs came after about 25 minutes of other tests, so the phone was warm, and a warm phone runs a little slower. Later the same day I let the phone cool down and left a minute between runs. With the fix it then gave 2.39, 2.37 and 2.38 times. So the fix costs nothing, and the warmth had cost about 5%.

Before this, I had measured how much energy polling uses. That measurement included all this needless writing to the log, so the true energy cost of polling can only be lower than I measured.

## What I have not checked

This is one phone. For the speed comparison I measured reading aloud, not chat.

Much of this has changed since. [The decision to turn polling on](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d86) did not last the day. [I turned it back off](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d90), the way llama.cpp had it, and set the fix aside in a separate copy of the code, together with the read-aloud work, to come back to later. Later still, llama.cpp itself changed to a mix of the two ways of waiting: it keeps asking for a short while, then goes to sleep. Llama Bro now does the same ([the current decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d259)), and [another note](/blog/three-ways-a-phone-can-wait-for-its-ai-chip-keep-checking-check-then-sleep-or-sl/) compares the three ways. llama.cpp now also asks the quiet way on Android, so my change is no longer needed and I have dropped it. I have not repeated this flood test on that newer version.

The lesson that holds: if the messages from your app stop appearing as soon as the AI chip starts work, look for a flood of someone else's messages before you look for a bug in your own code.

My full notes on these measurements are in [the research record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f162).

## The details, for engineers

The story above is complete without this section.

- The setting is `GGML_HEXAGON_OPPOLL=1` (`LlamaBroConfig.npuPolling`). With it, ggml-hexagon reads the DSP queue with a zero timeout in a loop.
- On Android, `dspqueue_read` with a zero timeout returns "expired", and Qualcomm's `libcdsprpc` logs this for every empty poll:

  ```text
  dspqueue_cpu.c:1864 … wait_signal_locked … DSPQUEUE_SIGNAL_RESP_PACKET
  ```

- The flood came from loading LFM3-1.7B on the NPU (`HTP0`) in the acceptance app's full minified build, cold start. Logcat's flow control (`LOGS OVER PROC QUOTA(300) … DROPPED`) then dropped the app's own lines, so the "loaded" line never reached logcat and `check.sh --device` failed.
- Upstream's `htp-drv.cpp` already sent a zero-timeout read to `dspqueue_read_noblock`, which answers "would block" without logging, but only under `#ifdef _WIN32`. Patch 0007 did the same on every platform, leaving one info line per queue.
- The speed test was `device-speech`: LFM3-Omni-2B `/tts` on `HTP0`, polling on. The cooled runs were on branch `voice/speech-npu` (patches 0001-0007), NPU sensors at 34-36 °C.
- Upstream now reads without blocking on a zero timeout wherever the symbol loaded (`htp-drv.cpp:190-191`), so patch 0007 no longer applies and was dropped.
