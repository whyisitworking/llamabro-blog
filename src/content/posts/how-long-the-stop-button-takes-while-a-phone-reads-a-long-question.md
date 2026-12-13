---
title: How long the Stop button takes while a phone reads a long question
description: Press Stop while a phone's AI is still reading a long question and it took up to 2.6 seconds before it could take the next one. Making each reading step smaller cut that to under half a second, and long questions were read just as fast.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f9
  - docs/research/findings.md#f10
  - docs/decisions.md#d17
  - research/p0/results/session1.md#p0-session-1-in-process-server-context-h-vs-llama-server-u
  - research/p0/results/session2.md#test-c-phone-defaults-npu-u-mtp-off-2-rounds
  - sdk/llamabro/src/main/kotlin/com/suhel/llamabro/ModelConfig.kt
  - docs/research/findings.md#f78
  - docs/architecture.md#42-streaming-and-cancellation
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for running AI models on an Android phone itself. Ask a model a very long question, such as a pasted document, and the phone first has to read all of it before it writes a word. Press Stop during that reading and the model is not ready for your next question straight away. On my phone that wait was between 1.7 and 2.6 seconds with the usual setting. After I changed one number it was between 0.37 and 0.44 seconds.

## Why Stop is not instant

A model reads text in small pieces, each roughly a word or part of a word. These pieces are called tokens. The phone does not read a long question in one go. It reads it in steps, and each step takes in a fixed number of these pieces. llama.cpp, the free, open-source program that does the work of running the model, notices a Stop press only between steps, never in the middle of one.

So after you press Stop, the wait is whatever is left of the step already running. llama.cpp's usual setting is 2048 pieces a step. On the phone's AI chip, the part of the phone built for AI work, one step that size takes close to three seconds to read. Stop lands somewhere inside that step, so the wait is part of those three seconds: here, 1.7 to 2.6 seconds. llama.cpp's usual settings suit a server, a big computer that answers many people at once, not a phone.

## What I changed

I cut the step from 2048 pieces to 512. The wait before the model could take a new question fell to between 0.37 and 0.44 seconds.

The phone got hot during the test, and a hot phone runs slower. So I ran every setting twice, in two rounds, and compare settings only within a round. Here are the waits from the second round, which ran entirely on an already hot phone, so every row was measured under the same conditions:

| Pieces read in each step | Wait after pressing Stop |
| --- | --: |
| 2048 (the usual setting) | 2.58 seconds |
| 1024 | 1.17 seconds |
| 512 | 0.44 seconds |

That is about six times quicker to let go. In that same round the long questions were read just as fast at 512 as at 2048. The memory used was the same too: 744 MB at 2048 and 743 MB at 512. MB means megabytes, a unit that a phone's memory is counted in. A smaller step would be a poor trade if it made long questions slower to read. Here it did not.

## Bigger groups did not help

There is a second number. Inside each step, the AI chip works through the pieces in smaller groups, one group after another. Usually each group is 512 pieces. With the step at 2048, each step holds several groups.

I also tried bigger groups, 1024 and 2048 pieces, with the step left at 2048. Reading was no faster, beyond the small differences you get when you measure the same thing twice. Groups of 2048 used 136 MB more memory. So I kept the groups at 512. With the step now also 512, each step is a single group.

## What is true now

These waits were measured at the start of November 2026, while the app was still being built. Llama Bro's kit still uses a step of 512, and the project's design notes still say the model is ready again only once the step it is on has finished. So a wait of about 0.4 seconds is the current one.

What you see on the screen is quicker than that. A few days after these tests, I checked again on the same phone. Stop was pressed while the phone was reading a long question, and the answer on screen stopped 2 to 4 milliseconds (thousandths of a second) later. That held on each of the three parts of the phone that can run a model: its AI chip, its graphics chip and its main processor. The reading step still finishes out of sight, and that hidden wait is the one this note measured. [A separate note](/blog/after-you-stop-a-long-message-the-next-reply-took-102-seconds-on-a-phone-s-main/) covers that later check and what happens to the next answer.

## What this does and does not tell you

This is one phone, a OnePlus 13, with one model, Qwen3.5 4B, running on the phone's AI chip. Qwen3.5 4B is one of the AI models you can download and run on a phone; "4B" means it is made of about four billion numbers. Each wait in this note comes from pressing Stop once. At the usual setting I pressed it four times, over two separate sittings of tests. At 512 I pressed it twice. Another phone or another model could give other waits. I measured the wait only when Stop was pressed while the phone was reading a long question. Stopping while the model is writing its answer is a separate case, and this note does not cover it.

I made 512 the standard setting in Llama Bro's kit, so an app built with it gets the quicker Stop without doing anything. An app can still choose another size. The reasoning and the other settings chosen for phones are in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d17).

## The details, for engineers

The note above is complete without this section. It maps the plain words to llama.cpp's settings.

- The step is `n_batch` and the smaller group is `n_ubatch`. The server checks for a cancel between `n_batch` passes, so a cancel waits for the pass in flight.
- The three table rows are `n_batch`/`n_ubatch` 2048/512 (upstream's defaults), 1024/1024 and 512/512. The step sizes in the table are the `n_batch` values.
- The bigger groups were 2048/1024 and 2048/2048, both with `n_batch` 2048.
- Llama Bro's SDK sets both to 512, as `batchSize` and `microBatchSize` in `ModelConfig`.
