---
title: Settings made for a big computer would have filled most of a phone's memory
description: The free program many people use to run AI models on their own computer comes set up as if memory were plentiful. Left that way on a phone, it could have taken about 14 GB. The settings I chose take about 1.4 GB at most, and each was measured on a phone.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [memory, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f11
  - docs/research/findings.md#f10
  - docs/research/findings.md#f9
  - docs/decisions.md#d17
  - research/p0/results/session2.md#checkpoints-and-ram-cache-trace-level-run-of-the-t7-conversation
  - research/p0/results/session2.md#test-c-phone-defaults-npu-u-mtp-off-2-rounds
  - research/p0/results/session1.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and a kit other apps can use, for running AI models on an Android phone itself, with nothing sent over the internet. It is built on llama.cpp, a free, open-source program that does the work of running a model. More exactly, it is built on llama-server, the part of llama.cpp that takes in questions from other programs and sends back the model's answers. People usually run llama-server on a big computer that answers several people at once. In the app, it does the same job inside the phone.

My claim is that the settings a program like that comes with are not a starting point for a phone. They were chosen for a machine with memory to spare, and each one has to be measured again before you trust it. Left as they came, these would have used up most of the phone's memory.

## One save point is about a twentieth of a gigabyte

When you chat with a model, it keeps its place in the conversation. If you go back and change something you said earlier, it does not have to read the whole chat again from the start. It jumps back to a saved copy of its place. The program calls that saved copy a checkpoint, and I will say "save point".

A save point is not small. I tested with Qwen3.5 4B, one of the AI models you can download and run on a phone ("4B" means it is made of about four billion numbers). For that model, one save point is 50.25 MiB. A MiB, like an MB, is about a million bytes, and a gigabyte (GB), the unit a phone's memory is sold in, is about a thousand of them. So a save point is about a twentieth of a gigabyte. That size is the same however long the chat is. And a chat makes two of them for every turn, where a turn is one message from you and the answer to it.

When you leave a chat, the program can keep it in the phone's memory, so that going back to it is quick. I ran a 10-turn chat and had it kept that way. It took 1,080 MiB, a little over a gigabyte, and that was the chat alone, with the model not counted. The chat had made 20 save points. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f11) has the run.

## What the settings it came with add up to

As it comes, llama-server allows four chats going at once. Each of those may keep up to 32 save points. On top of that, it may keep up to 8 GB of chats you have left, so that going back to them is quick.

Worked out for the worst case, four chats of 32 save points at 50.25 MiB each come to 6.4 GB. The chats you have left add up to 8 GB more. That is about 14.4 GB before the model itself, which takes another 2.8 GB. The phone I measured on, a OnePlus 13, has 15.5 GB of memory in all, and the phone's own system and other apps need some of that too. My notes say that on an ordinary phone with 8 GB, Android would close the app well before the saved chats had used all that room.

```sketch
kind: bars
alt: The most memory the saved chats could take is about 14.4 GB with the settings llama-server comes with and about 1.4 GB with the ones I chose, not counting the model.
caption: Worst case, worked out from sizes measured with Qwen3.5 4B on a OnePlus 13. The model is not counted.
unit: GB
bars:
  - { label: The settings it came with, value: 14.4, tone: soft }
  - { label: The ones I chose, value: 1.4, tone: warm }
```

That is a worst case. Nobody sits in four chats of 32 save points. But a phone does not say no politely. When it runs short, the app closes in the middle of a chat, and the person using it has no idea why.

## What I chose, and what I checked

For the phone I set one chat at a time, 8 save points per chat, and room for about 1 GB of chats you have left. Together those come to about 1.4 GB in the worst case. I also changed how big a chunk of your message the program reads at once, which I come to below. [The decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d17) says each setting was measured on a phone. What I can show for them:

- **Save points.** Eight cover about the last four turns of a chat. A chat you leave, kept with that limit, takes about 430 MiB, a little under half a gigabyte. So the 1 GB of room holds about two of them.
- **Reading in smaller chunks.** Before a model answers, it reads your message, in chunks of a set number of pieces of words. It only notices that you pressed stop between one chunk and the next, so a bigger chunk means a longer wait after you press stop. With chunks of 2,048 pieces, the size it came with, the app took between 1.7 and 2.6 seconds to be ready again after I pressed stop while it was reading a long message. With chunks of 512 it took 0.37 to 0.44 seconds. It read just as fast, and used the same memory. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f9) has the table.

One setting I left as it came. It decides how much of each chunk the phone works on in a single step, and it starts at 512. Raising it to 1024 or 2048 made reading no faster than the normal difference from one run to the next. At 2048, the most memory the program used during the test was 879 MB, against 744 MB at 512. So I left it alone. Measuring again does not always overturn a setting. It tells you which ones to keep.

## The strongest objection

The settings it came with are not wrong. They suit what llama-server is usually for: one big computer answering several people at once, with memory to spare. A phone has one person on it, and no memory to spare.

A fairer objection is about what I gave up. With fewer save points, changing something far back in a long chat means the model reads much more of it again, so you wait longer for the answer. I cannot say from my notes how often that happens to a real person. I took that trade because the alternative was the app closing.

## What this does not show

One phone, one model, and one 10-turn chat. A model with a bigger save point would change every figure here. The 1.4 GB is a worst case worked out from the sizes I measured, not a reading of the phone while in use.

If you are moving a program made for a big computer onto a phone, its settings are where I would look first. The numbers above are in [the notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p0/results/session2.md), and the app that uses them is on [the project page](/projects/llama-bro/).

## The details, for engineers

Everything above is the whole argument. This section gives the setting names and test conditions, for anyone who wants to check the work.

- **The settings.** llama-server's defaults are four slots (`n_parallel`), 32 checkpoints per slot (`n_ctx_checkpoints`) and an 8 GiB RAM cache (`cache_ram_mib`). Llama Bro uses `n_parallel` 1, `n_ctx_checkpoints` 8, `cache_ram_mib` 1024, and `n_batch` and `n_ubatch` both 512. All can be overridden in `ModelConfig`.
- **Chunks and steps.** The chunk in the story is `n_batch`: the server checks for cancel between passes of up to `n_batch` tokens. The setting left alone is `n_ubatch`, the size of the step inside each pass. "Ready again" means the slot was freed. The tests ran on the phone's NPU.
- **Comparisons.** The phone heats up after a few minutes of steady work on its AI chip, which slows it, so speeds were compared only within one round of tests, never across rounds. Memory is the peak during each test.
