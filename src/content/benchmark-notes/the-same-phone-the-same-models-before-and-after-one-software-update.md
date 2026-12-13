---
updatedDate: 2026-12-13
sources:
  - docs/research/findings.md#f225
  - docs/research/findings.md#f224
  - docs/research/findings.md#f219
  - docs/research/findings.md#f178
  - docs/decisions.md#d258
  - docs/release-notes.md#221-alpha
  - BENCHMARKS.md#every-number
derived:
  - { value: "1.8", from: "1701 / 934" }
  - { value: "1.9", from: "4517 / 2358" }
  - { value: "2.2", from: "2048 / 934" }
  - { value: "1.2", from: "2048 / 1701" }
asides: []
---

## How to read this report

An AI model needs a program to run it, and that program gets updated from time to time. This report asks one question: after one such update, did the same AI models on the same phone get faster, and did anything get worse?

The phone is a OnePlus 13, an Android phone. It runs [Llama Bro](/projects/llama-bro/), my app for running AI models on the phone itself, and the kit other apps can use to do the same. The program underneath is llama.cpp, a free, open-source program that does the work of running a model. Llama Bro is built on it.

A phone has three chips that can run a model: its main processor (the CPU), its graphics chip (the GPU), and its AI chip (the NPU, the one built for AI). I ran two models on each of the three chips, first with an older version of llama.cpp and then with a newer one.

The two models are Qwen3.5 4B and LFM3-Omni 2B. Both are AI models you can download and run on a phone. A model is made of a great many numbers, and the "4B" and "2B" say how many: about four billion and about two billion. LFM3-Omni 2B can also answer out loud.

A model reads and writes in small pieces of words, called tokens: each is roughly a word or part of one. Reading is taking in your message and anything sent with it, such as a document. Writing is producing the answer. Both are counted in pieces of words a second, so a bigger number is faster. Load time is how long you wait, after you pick a model, before it is ready.

## What changed

**The AI chip reads much faster.** Qwen3.5 4B now reads a message of about 2,000 pieces of words at 1,701 a second, where it read 934: about 1.8 times as fast. Taking in that message used to take about 2.2 seconds and now takes about 1.2. LFM3-Omni 2B went from 2,358 to 4,517 a second, about 1.9 times as fast. In practice, a long document or a long chat is taken in in roughly half the time.

**Writing on the AI chip is a little faster.** Qwen3.5 4B writes 17.4 pieces of words a second against 15.3, and LFM3-Omni 2B 42.5 against 36.3. Reading is where this update helps most.

**On the graphics chip, Qwen3.5 4B is ready in less than half the time**: 17.7 seconds after you pick it, against 40.3. I have not worked out what caused that.

## What it cost

Inside, a model's work is a vast amount of arithmetic. The new version of llama.cpp does most of the AI chip's arithmetic with coarser numbers. A computer stores each number in bits, each a single 0 or 1. The new way gives most numbers 8 bits, which can tell only 256 different values apart. The old way gave each 16 bits, which can tell 256 times as many apart. Smaller numbers are quicker for the chip to handle, and slightly less exact.

To see how much less exact, I ran Qwen3.5 4B on the AI chip and on the main processor and compared them. The main processor does the arithmetic the long way, without this shortcut, so I used its results as the yardstick. I looked at two things:

- **How well it guesses text.** One standard score, called perplexity, measures how well a model predicts a sample of text. Lower is better. On the AI chip the score went up, that is, got worse, by 0.8%: a small change.
- **Whether it picks the same next word.** A model writes one piece at a time, each time picking the piece it thinks likeliest. With the new arithmetic the AI chip picked the same piece as the main processor 95 to 96% of the time. With the old 16-bit numbers it was 98%.

I also tried eight chat messages. All eight answers made sense. Where an answer first differed from the main processor's, the two words it was choosing between had been almost equally likely.

The model's voice paid a separate price. A second change in the new version holds some of the in-between results of each calculation in 16 bits instead of 32. That is part of why reading got faster, but it slows the voice. With the change, LFM3-Omni 2B speaks at about 1.8 times real time: it makes about 1.8 seconds of speech for every second it works, so it stays ahead of what you hear. Without the change it speaks at about 2.0. Those two are rounded; in my measurements they were 1.76 to 1.83 and 2.02 to 2.05, so the change costs about 13%. I do not know why it slows the voice.

llama.cpp comes with its own default choices for how the AI chip does this arithmetic. I was shown four different combinations side by side, with their speed, their accuracy and how fast the voice spoke, and chose to keep llama.cpp's defaults. Llama Bro does not change them.

## What not to conclude

- The faster reading on the AI chip comes from new code written by llama.cpp's engineers, used with their default choices. What caused the other changes between the two versions has not been pinned down.
- The before and after figures were not taken the same way. The before figures come from one run of the tests. The after figures are the middle result of three runs, on a different day and with a different version of Llama Bro's own code.
- The main processor's reading looks slower, 47.4 pieces of words a second against 64.5, but that is most likely the phone, not the update. The main processor slows by up to a third as it heats up during a test, so a single run can catch it warm or cool. When I ran the new version and one from between the two, taking turns, on the main processor, they were level. I did not run that test against the older version itself.
- I have not looked into the small changes in the graphics chip's reading and writing.
- This is one phone and two models. I did not measure how much accuracy the update costs on the graphics chip or the main processor.
