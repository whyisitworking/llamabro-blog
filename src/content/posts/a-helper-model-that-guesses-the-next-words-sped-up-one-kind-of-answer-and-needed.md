---
title: A second AI model that guesses ahead made answers meant for apps 2.3 times faster, and took 2.9 GB more memory
description: On my phone, letting a second, smaller AI model guess the next few words made answers written in a fixed layout for other programs to read 2.3 times faster. It made ordinary writing slower, and it took 2.9 GB more of the phone's memory. A speed feature should come with its memory price, and be offered only to apps that can pay it.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [speculative decoding, NPU, memory, Llama Bro]
sources:
  - docs/research/findings.md#f73
  - docs/research/findings.md#f90
  - docs/research/findings.md#f66
  - docs/decisions.md#d36
  - research/pf/draft-models/results.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, with nothing sent over the internet, and the kit other apps can use to do the same. This post is about a speed feature I tested, and my claim is simple: a feature that makes an AI model answer faster has a price in the phone's memory, and the price belongs on the label. The feature should be offered only to apps that can spare that memory.

The feature is a way of guessing ahead. An AI model normally writes its answer one small piece at a time, each piece roughly a word or part of one, and every piece takes a full turn of the model's work. In the kind of guessing ahead I tested, a second, much smaller model, which I will call the helper, quickly suggests the next several pieces, and the main model checks all of them in one turn. The pieces it agrees with are kept, so the answer arrives sooner. The helper I tested is called DFlash, and it was made to work with the main model I used. I [wrote before about other ways of guessing ahead](/blog/letting-a-phone-s-ai-guess-ahead-made-a-code-edit-about-nine-times-faster/) that need no second model, such as copying the likely next words from what you typed.

## What it bought

I tested it on my phone, a OnePlus 13, with a main model called Qwen3.5 4B. It is one of the AI models you can download and run on a phone, and the "4B" is its size: it is made of four billion numbers, learned in training, that it uses to work out what to write. Each answer was 256 pieces long. A phone has more than one chip that can run a model, and I tried two of them: a chip built for AI work, which I call the AI chip, and the phone's main processor. On the AI chip I ran each test twice; on the main processor, once.

Some answers are not meant for a person to read. An app can ask the model to answer in JSON, a strict layout of labelled fields, brackets and quotation marks, so that the app's own code can read the answer and act on it. For that kind of answer, on the AI chip, the helper made the phone write about 2.3 times faster than with no guessing at all. For ordinary writing, the kind you would read in a chat, it was slower than not guessing. On the main processor it was slower for every kind of answer I tried. The speeds are in two reports: [guessing off against on](/benchmarks/guessing-ahead-speeds-up-fixed-format-answers-by-half-on-the-phone-s-ai-chip-and/), and [four ways of guessing ahead compared](/benchmarks/four-speed-up-tricks-on-a-phone-one-doubles-fixed-format-answers-none-helps-pros/).

So the speed-up is real, narrow, and comes with a way to make things worse.

## What it cost

The helper is a separate file that has to be downloaded, and it has to sit in the phone's memory next to the main model while you chat. Its file is 685 MB, or megabytes; a gigabyte (GB, the unit a phone's memory and storage are sold in) is about a thousand of them. But the phone lost far more memory than that. Once the main model was running on the AI chip, the phone's free memory, the part not already in use that an app could still be given, went down by 6.3 to 6.4 GB with the helper, against 3.3 to 3.5 GB with no guessing. That is about 2.9 GB more. On the main processor the extra was 1.5 GB. On the AI chip, the model also took a second or two longer to get ready before the first answer.

I also saw the cost from inside the app. Llama Bro decides by itself how long a conversation the model can keep in mind at once. Room for a longer conversation takes more memory, so Llama Bro gives the conversation as much room as fits in the phone's free memory. On the same phone, right after the helper's test, without the helper it gave the conversation room for 16,384 pieces of words. With the helper on, even room for 4,096 pieces, a quarter as many, would have needed about 6 GB of free memory, and the phone had about 4 GB. So Llama Bro refused to start the model, and I think it was right to. Part of the extra is the helper itself, and part is that the main model needs more memory of its own when the helper is on. The cost is in two places.

That is the part a speed chart leaves out. The memory was not free for the app. It came out of the room that the conversation would otherwise have had.

## What I decided

Apps that use Llama Bro will get the helper only if they ask for it by name. It will never be switched on for them automatically. It also has to wait until Llama Bro can download the helper's file along with the main model, and from then on the helper's memory will be counted when Llama Bro works out how much room a conversation can have. [The decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d36) says it suits an app that needs JSON answers from the AI chip and can spare about 3 GB. I also tried two other helpers, made by other people for the same main model. Both were slower than no guessing at all in every test, so they are left out.

## The best objection

Phones have a lot of memory now, so why not turn it on and let the app have 2.9 GB?

Because the phone is not the app's alone. My phone, with its usual apps open, had about 4 GB free when I tried, and the helper needed about 6 GB. Another phone, with more apps open, or less memory to begin with, will have less. A faster mode that could make an app close in the middle of a chat, or that leaves less room for a long conversation, has bought a speed number with the thing the person came for. And where the answer is ordinary writing, the 2.9 GB buys a slower answer.

The objection is right about one thing. On a phone with the room, and for an app that mostly asks for JSON answers, the trade is good. That is why it will be on offer at all.

## What I did not test

One phone, one main model, two rounds on the AI chip and one on the main processor. I did not try the phone's third chip that can run a model, its graphics chip. I did not measure battery. A better-trained helper might behave differently. The one way I know of to lower the memory cost is to have the helper guess fewer pieces at a time: fewer costs less.

## The details, for engineers

Everything above is the whole argument. This section is the exact figures behind it.

- **The arms.** Qwen3.5 4B as the target, with Q8_0 draft GGUFs: DFlash (`z-lab/Qwen3.5-4B-DFlash`, 685 MB), plus the community's EAGLE-3 (259 MB) and DSpark (696 MB). 256-token replies; the NPU (the AI chip) in 2 rounds, the CPU (the main processor) in 1. Speeds on the NPU: JSON at 32.6 to 36.0 tokens a second with DFlash, against 14.6 to 14.9 with speculation off; prose at 10.0 to 11.6 against 14.9 to 15.2.
- **The other helpers.** EAGLE-3 and DSpark were slower than off for every output with the checkpoints that exist, so [D36](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d36) leaves them out.
- **The memory.** The drop is in Android's `MemAvailable`: 6.3 to 6.4 GB with DFlash on the NPU, 3.3 to 3.5 GB with speculation off.
- **The context check.** Llama Bro's `ContextSize.Auto` picks the largest context that fits the free memory. Without the draft it chose 16,384 tokens. With it, 4,096 tokens needed 6,060 MiB against 3,984 MiB available, so it refused. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f90) shows the projection within 4% of a real load on my computer, and that the target's own context memory grows when the draft is on (the original llama.cpp keeps 15 extra copies of the recurrent state for it, +754 MiB), on top of the draft's share.
- **The decision.** DFlash is an opt-in, never chosen by `Speculative.Auto`, once the hub can fetch a draft file next to the model. The draft's memory counts in `ContextSize.Auto`'s budget.
