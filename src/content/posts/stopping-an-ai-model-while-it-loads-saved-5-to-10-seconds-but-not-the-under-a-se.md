---
title: Stopping an AI model while it loads saved 5 to 10 seconds, but not the "under a second" I had promised
description: On my phone, pressing Cancel while an AI model was still loading stopped it in 0.4 to 1.8 seconds when the phone's main processor did the work, and in about a second when its AI chip did, instead of waiting 6 to 11 seconds for the load to finish. The next load worked.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [memory, Android, NPU, Llama Bro]
sources:
  - docs/research/findings.md#f148
  - docs/research/findings.md#f145
  - docs/decisions.md#d67
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for running AI models on an Android phone itself. Before you can chat, the app has to load the model: copy its file from the phone's storage into the phone's working memory and get it ready to answer. That takes several seconds, and a person who opened the wrong model, or changed their mind, wants a Cancel button that works. This note is about how fast Cancel is.

## What I had promised

When I decided to make loading cancellable, I wrote down that leaving the screen would stop it "in well under a second" while the model's file is being read. [The decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d67) adds that this would not hold for every step of loading.

Loading happens in steps. First the model's file is read into memory. Then the model is got ready to answer. When the phone's AI chip is used, that chip also has to be set up for the model.

The loading is done by llama.cpp, the free, open-source program that runs the model and that Llama Bro is built on. While it reads the file, llama.cpp checks in every so often with the program that started it, to ask whether it should keep going or stop. The part of llama.cpp that Llama Bro uses always replied "keep going". [So before this change, pressing Cancel did not stop the load](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f145): it ran all the way to the end, and only then did the app throw the loaded model away.

The change was small: that reply now says "stop" once a person has cancelled, so the reading stops. The later steps, getting the model ready to answer and setting up the AI chip, have no such check-in, so they cannot be stopped part-way. A cancel that arrives during one of them has to wait for it to finish. The test below ran with the change in place.

## The test

A phone has more than one chip that can run an AI model. The main processor runs everything else on the phone too. The AI chip is built just for AI work. Llama Bro can use either, so I tested both.

The model was Qwen3.5 4B, one of the AI models you can download and run on a phone. It is made of four billion numbers, stored in a compressed form so the file is smaller. I started loading it on my phone, and a small test program I wrote for this cancelled the load about a second later, standing in for a person pressing Cancel. I timed how long it took from the cancel until the load had fully stopped. Then I loaded the same model all the way, to check that the cancel had left nothing broken behind. I did this twice on the main processor and twice on the AI chip. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f148) has the setup.

The times to cancel are in ms, short for milliseconds: thousandths of a second.

| Chip | Time to cancel | The full load that followed |
| --- | --: | --: |
| Main processor, first run | 418 ms | 11.3 s |
| Main processor, second run | 1,816 ms | 9.8 s |
| AI chip, first run | 970 ms | 5.9 s |
| AI chip, second run | 971 ms | 6.8 s |

Waiting a load out takes 6 to 11 seconds, so cancelling saves 5 to 10 seconds. Every load that followed a cancel worked, so a cancelled load leaves nothing broken behind.

## What did not match the promise

Only the first run on the main processor came in well under a second. The second took 1,816 ms, nearly two seconds, and both runs on the AI chip only just made it, at 970 and 971 ms. "Well under a second" was optimistic.

I did not measure why. My guess for the second main-processor run: the phone still had the model's file in its memory from the run before, so reading it went much faster and was already over by the time the cancel came, a second in. The cancel then arrived while the model was being got ready to answer, a step that cannot be stopped, so it had to wait for that step to end. My guess for the AI chip is that its steady one second is the time it takes to undo the chip's own set-up for the model. I did not test either guess.

## What this means

Cancelling is worth adding, and it is safe. Show a person a wait of about one to two seconds, not an instant stop.

This is one phone, one model and two runs on each chip, and in these runs I only loaded the model, never asked it anything. Where the time goes after a cancel is still unmeasured.

## The details, for engineers

The story above is complete without this section.

- The model was Qwen3.5 4B in `Q4_K_M` quantisation. "Main processor" is the CPU and "AI chip" is the NPU, selected with `DevicePolicy.Only(Cpu)` and `Only(Npu)`.
- The test was a throwaway instrumented test in the acceptance app: `job.cancel()` after `delay(1_000)` on the `loadModel` call, timed from cancel to `join`. It was not committed.
- Before the change, llama-server's progress callback never let llama.cpp abort a load (F145), so a cancelled load ran to its end and was then freed. D67 carries a small patch that makes the callback ask a stop hook, and Kotlin answers whether the caller's coroutine is still active, so an abort lands within one chunk of weight reading. The stages without a callback (context creation, warm-up, GPU kernel compile, NPU session set-up) finish first, then the model is freed. No inference ran in the test.
- The step that cannot be stopped is context creation. The guess for the slow second CPU run is that the file was already in the page cache, so the weights were read within the first second and the cancel landed in context creation. The guess for the NPU's steady ~1 s is its session teardown. Neither was measured; freeing, NPU teardown and the unstoppable stages are still to be timed.
