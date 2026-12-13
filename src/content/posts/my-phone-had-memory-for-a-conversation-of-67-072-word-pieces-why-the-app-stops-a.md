---
title: My phone had room for a conversation of 67,072 pieces of words. Why my app stops at 16,384
description: Left to use all the free memory, the AI chat app on my phone would have kept room for a very long conversation, whether or not anyone ever had one. The app now stops at a set length. Here is why, and how long you would wait for an answer in a very long conversation.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [memory, Llama Bro]
sources:
  - docs/research/findings.md#f66
  - docs/decisions.md#d34
  - research/p2/fit-memory/README.md
  - research/p2/fit-memory/results.md
  - sdk/README.md#context-size
  - docs/decisions.md#d57
  - docs/decisions.md#d45
derived:
  - { value: "11", from: "32 * 1000 / 48 / 60" }
  - { value: "15", from: "32 * 1024 / 37 / 60" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for chatting with an AI on an Android phone, and the kit other apps can use to do the same. The AI runs on the phone itself, with nothing sent over the internet. One setting in it decides how long a conversation the AI can keep in mind at once. Leave that setting on automatic and the app has to choose a length. This note is about why it does not simply pick the longest one the phone could hold.

## How long a conversation the phone could hold

An AI model reads and writes in small pieces, each roughly a word or part of one. How long a conversation it can keep in mind is counted in these pieces.

The AI model I tested is Qwen3.5 4B, one of the AI models you can download and run on a phone. A model is a very long list of numbers, and the "4B" in its name means it has four billion of them. I tested it on my phone, a OnePlus 13.

A phone like this has three chips that can run a model: its main processor, its graphics chip and its AI chip. Before the app had an upper limit, it picked the longest conversation it judged the phone had free memory for. On the main processor that came to 53,760 pieces. On the graphics chip it came to 67,072.

Those numbers are, if anything, too low. Back then the app counted the free memory in a way that came out short on this phone, and the way it counts now would have allowed even more.

That is a lot of conversation. On the graphics chip and the AI chip, the memory for all of it is taken the moment you open the model, before you type a word. It stays taken whether or not anyone ever has a chat that long. On the main processor it is taken bit by bit as the conversation grows.

## How long you would wait in a very long conversation

Memory is not the only price. Before the AI can answer, it has to read everything in the conversation so far, and a long conversation takes a long time to read.

I keep notes on every test I run for Llama Bro. For a conversation of about 32 thousand pieces, with the same model on the same phone, those notes give two rough figures:

- On the AI chip, the reading takes about 40 seconds.
- On the main processor, the notes say it takes "about 10 minutes".

The second figure is a little short. The same notes say the main processor read between 37 and 48 pieces a second. At that pace, 32 thousand pieces take between 11 and 15 minutes. The notes do not say how either figure was timed, so take them as the rough size of the wait: under a minute on the AI chip, more than ten minutes on the main processor, before the first word of the answer.

## Where the app stops

On automatic, the app now picks no more than 16,384 pieces, and never fewer than 4,096. If the phone does not have the memory even for 4,096, the app opens the model with room for 4,096 anyway, and passes on a warning that says how much memory was needed and how much was free. Another app built with the Llama Bro kit can choose instead to refuse to open the model when that happens.

My notes give these reasons for 16,384:

- Ollama and LM Studio, two popular programs for running AI models on your own device, and Apple's own AI model built into its devices, all give a conversation room for 4,096 pieces unless you change it.
- Current models can use 1 to 3 thousand pieces on a single reply when they think a problem through or look something up. Four times that usual 4,096 leaves room for a real conversation.
- For a model with three billion numbers, the memory a conversation of 16,384 pieces needs stays near 1.8 gigabytes (GB, the unit a phone's memory and storage are sold in).

The wait for a very long conversation is not among those reasons. I am telling you about it because it is the other cost of having no upper limit, not because it settled the number.

An app that wants longer conversations, for long documents say, can set its own limit.

## The details, for engineers

The story above is complete without this section. Lengths are in tokens. In the SDK, `ContextSize.Auto` is the default, and `ContextSize.UpTo(n)` applies the same fit with your own ceiling:

```kotlin
llama.loadModel(ModelSource.file(path))                                          // ContextSize.Auto
llama.loadModel(ModelSource.file(path)) { contextSize = ContextSize.UpTo(65536) } // Auto, with your ceiling
llama.loadModel(ModelSource.file(path)) { contextSize = ContextSize.Fixed(8192) } // exactly this
```

With the cap in place, the CPU, the GPU and the NPU all loaded 16,384 tokens for this model. The budget is the kernel's `MemAvailable`, less Android's low-memory threshold, the prompt cache, an image encoder's file and a reserve (`memoryReserveMib`, 512 MiB by default). The uncapped 53,760 and 67,072 were picked with `ActivityManager.availMem` as the budget, which on this OnePlus build reads gigabytes below `MemAvailable`. The 32K prefill figures are from the same finding; the 1.8 GB is D34's figure for a dense 3B model's KV cache at 16K. When even 4096 tokens do not fit, `MemoryCheck.Warn` (the default) loads at 4096 and fills `loadReport.memoryWarning`; `MemoryCheck.Refuse` fails with `ModelLoadFailed(InsufficientMemory)`. `loadReport.contextSize` and `contextReason` say what was picked and why. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f66) has the memory measurements, and [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d34) has the ceiling.
