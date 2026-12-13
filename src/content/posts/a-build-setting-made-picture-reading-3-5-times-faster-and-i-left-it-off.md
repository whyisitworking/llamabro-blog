---
title: A build setting made picture reading 3.5 times faster, and I left it off
description: One setting, chosen when my app's program is built, made my phone's main processor read a picture 3.5 times faster. It did nothing for ordinary text, and it changed what the AI wrote. I chose a smaller fix instead.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [methodology, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f126
  - docs/research/findings.md#f123
  - docs/research/findings.md#f127
  - research/b12352/README.md#result
derived:
  - { value: "3.5", from: "18.1 / 5.2" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, with nothing sent over the internet, and the kit other apps can use to do the same. One thing a model can do there is look at a picture and answer questions about it. When the phone's main processor, the CPU, did that work, it was slow. A single setting made it 3.5 times faster. I did not turn that setting on, and this post is about why.

My claim: a speed-up in one task is not worth changing the answers in every task. If a setting makes the whole program behave slightly differently, the cost lands everywhere, and the gain lands in one place.

## The slow part

Llama Bro does its work with llama.cpp, a free, open-source program that runs the model. llama.cpp arrives as source code, the text a programmer writes. Before a phone can run it, a tool called a compiler has to turn that text into a working program, a step called building. The compiler accepts settings, called flags, that change how it builds the result.

The model in this test was Qwen3.5 0.8B, a small AI model that can be downloaded and run on a phone. "0.8B" means it is made of 0.8 billion numbers. With the program built the usual way, the phone's main processor took 18.1 seconds to read one picture, 640 by 480 pixels (the dots a screen or photo is made of), before it could start answering.

Some phones also have a chip built for AI work, called the NPU. When the phone has one, that chip reads the picture instead, and it takes 0.35 seconds. The slow way only runs on phones without that chip, or when an app asks for the main processor on purpose. So it is a smaller problem than it first looks, but on those phones 18 seconds is a long wait.

Then I found a compiler setting that brought the same picture down to 5.2 seconds. The answer about the picture was unchanged.

```sketch
kind: bars
alt: The phone's main processor takes 18.1 seconds to read the picture when the program is built the usual way and 5.2 seconds with the setting turned on.
caption: Qwen3.5 0.8B reading a 640 by 480 picture on the phone's main processor. Two runs each.
unit: s
bars:
  - { label: Usual build, value: 18.1, tone: soft }
  - { label: With the setting, value: 5.2, tone: warm }
```

## What the setting does

The setting lets the compiler add up decimal numbers in whatever order it finds fastest. Adding numbers in a different order can give a very slightly different total, because each step rounds a little. So the setting can shift, very slightly, any sum of decimal numbers that llama.cpp does on the main processor, not just the ones used to read pictures.

That is why I tested the part I cared about next: plain text, which is what most people use. I took one model, Qwen3.5 4B, a larger model of the same family, and ran it on the main processor both ways: three rounds, taking turns, with the phone kept cool. A phone slows itself down as it heats up, so a warm phone would muddy the comparison. A model reads and writes in small pieces, roughly a word or part of one, called tokens.

- Reading a passage of 2,071 pieces of words: 63.2 pieces a second as usually built, 61.2 with the setting.
- Writing an answer of 128 pieces of words: 14.7 pieces a second as usually built, 14.3 with the setting.

The setting does not make text any faster. The small differences are no bigger than the phone's own drift in speed as it warms and cools between rounds; in the third round the setting was slightly ahead. The reason, as far as my notes go: this model is compressed, and the heavy sums it does on text are done with whole numbers. The setting only changes how decimal numbers are added, so it leaves those sums alone.

The answers did change. I asked five questions with the model's random choices turned off, so each question should give the same answer, word for word, every time. With the setting, three of the five answers came out differently. One was worded differently from the 15th word on. One gave a block of computer code where the usual build gave a sentence. One put a colon inside bold text instead of outside it.

## The objection

All of those answers were still correct. A colon in a different place is not a bug, and a person would never notice. If the setting makes picture reading 3.5 times faster, why not take it?

Because I would be paying in every task for something that helps in one. Anyone running a model on the main processor would get answers that differ from the standard version of llama.cpp for Android, for no speed in return. The differences are small, but they would be there on every phone without an AI chip, in every app built on Llama Bro. One phone and five questions is a small test. But the gain on text was nothing beyond drifting speed, so a bigger test would have to find a gain to change my mind.

## What I did instead

The 18.1 seconds had a narrower cause. The part of the model that reads pictures keeps its numbers in one particular compact form. llama.cpp has a quick way to do sums on numbers in that form for several kinds of processor, including the kind in most laptops and desktop computers, but not for the kind phones use. So on a phone it fell back to a slow, step-by-step way. The problem had already been reported to the people who make llama.cpp, and a fix was waiting for them to accept it: a change of 19 lines that lets a phone's processor work on eight of those numbers at once.

I carry that change in Llama Bro as a patch: a small edit to llama.cpp's code that I apply myself until the original includes it. I measured it in a separate test, with a cooler on the phone's back, so its numbers are not the ones above. There the picture took 16.5 seconds without the patch and 3.1 seconds with it, with the setting left off. And the text answers on the main processor came out identical, letter for letter, with or without the patch. I tell that story in [Reading a picture took 16 seconds on the phone's main chip](/blog/reading-a-picture-took-16-seconds-on-the-phone-s-main-chip-nineteen-lines-of-cod/). The patch's record is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f127). The setting's own record is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f126).

The fix itself is the work of llama.cpp's contributors. I read it line by line and measured it on the phone.

## What I would say to someone tempted by the setting

Measure what else it touches before you measure what it speeds up. A gain in the place you were looking is easy to see. A change in every other place is only found if you go and look.

I also did not close the question. There is a better option still: a different copy of the picture-reading part, with its numbers stored in another compact form. It read the picture in 1.8 to 2.5 seconds without changing how the sums are done. Using it means changing which file Llama Bro downloads by default, and that is a separate decision I have not made.

## The details, for engineers

The post is complete without this section.

- The flag is `-ffp-model=fast` (with `-fno-finite-math-only`), applied to the CPU variants of llama.cpp b12352. It lets the compiler reorder float sums, so every CPU computation can change slightly.
- The text A/B used Qwen3.5 4B Q4_K_M: prefill of 2,071 tokens, 63.2 against 61.2 t/s; decode of 128 tokens, 14.7 against 14.3 t/s. Q4_K's matrix multiplies run on integer dot products, which the flag does not touch. Three of five greedy replies differed.
- The picture reader is the BF16 projector of Qwen3.5 0.8B. `ggml_vec_dot_bf16` has SIMD paths for x86, RISC-V, POWER and s390 but none for ARM, so on a phone a BF16 matmul runs a scalar loop. The fix is upstream PR #30432 (19 lines, 8 BF16 values per step), carried as a patch.
- The faster alternative is the F16 projector, at 1.8 to 2.5 seconds with unchanged numerics.
