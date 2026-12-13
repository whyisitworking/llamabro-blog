---
updatedDate: 2026-12-13
sources:
  - docs/research/findings.md#f73
  - docs/decisions.md#d36
  - research/pf/draft-models/results.md
  - research/pf/draft-models/README.md#method
derived:
  - { value: "4", from: "885 / 222" }
  - { value: "270", from: "3737 - 3468" }
asides: []
---

## How to read this report

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, and the kit other apps can use to do the same. This report is about how fast the phone writes an answer, and four tricks that try to make it faster.

An AI model writes its answer one small piece at a time, roughly a word or part of one. These pieces are called tokens, and speeds here are in pieces a second, so bigger is faster. One trick for going faster is guessing ahead: something cheaper guesses the next few pieces, and the model checks all the guesses in one step. Each right guess saves time and each wrong one wastes it. [The report on the built-in guesser](/benchmarks/guessing-ahead-speeds-up-fixed-format-answers-by-half-on-the-phone-s-ai-chip-and/) explains this in full.

Some models come with a guesser built in. The project's notes call it MTP. This report puts it next to three other guessers, named DFlash, EAGLE-3 and DSpark. Each of those three is a small extra model that does the guessing, and each comes as its own file to download: 685, 259 and 696 MB. MB is megabytes, a small unit of file size; a gigabyte (GB), the unit a phone's memory and storage are sold in, is about a thousand times bigger.

The phone is a OnePlus 13. The model is Qwen3.5 4B, one of the AI models you can download and run on a phone. Every way of guessing, and guessing turned off, ran on two of the phone's chips: its AI chip and its main processor. Each wrote two kinds of answer: ordinary writing (prose), and JSON, a fixed format apps use to pass data to each other, where much of each answer is predictable. This was a separate test from the other report, so its figures for the built-in guesser differ slightly.

## What the numbers say

**DFlash wins, and only for JSON on the AI chip.** It writes JSON at 32.6 to 36.0 pieces a second, against 14.6 to 14.9 with guessing off and 21.9 to 22.3 with the built-in guesser. That is 2.3 times as fast as with guessing off, and 1.5 times as fast as the built-in guesser. Only about half of its guesses were right, 225 of 435, and it still came out well ahead.

**For prose, none of them helps.** DFlash writes prose at 10.0 to 11.6 pieces a second, against 14.9 to 15.2 with guessing off.

**EAGLE-3 and DSpark lose everywhere.** On the AI chip, EAGLE-3 is slower than guessing off for every kind of answer (9.6 to 11.8). It also slows the step before writing, when the model reads the whole question: from 885 pieces a second to 222. So with EAGLE-3 a long question takes about 4 times as long to read before the answer even starts. DSpark is slower still (6.2 to 9.4). DFlash's file comes from the people who created DFlash. For EAGLE-3 and DSpark, the only files that exist for this model were made by other people, not by the teams that created those two. A better-made file could do better, and could be tested the same way.

**On the main processor, every one of the three is slower than guessing off.** DFlash writes JSON at 8.2 pieces a second against 10.0, and prose about four times slower.

**The price is memory.** With guessing off, getting the model ready on the AI chip takes 3.3 to 3.5 GB of the phone's free memory. With DFlash it takes 6.3 to 6.4 GB: about 2.9 GB more, far more than DFlash's 685 MB file. That is memory an app could otherwise use to hold a longer conversation. The built-in guesser costs about 270 MB.

## What this means

- **DFlash suits apps that mostly ask for data, on the AI chip, on a phone with about 3 GB of memory to spare.** A chat app, whose answers are mostly prose, gains nothing. So in Llama Bro, DFlash is never on by default: an app built with Llama Bro has to switch it on deliberately. EAGLE-3 and DSpark are left out.
- **Every guesser changed the wording slightly.** On the AI chip, all four, the built-in one included, wrote an answer that differed from the one with guessing off, at the same two places. DFlash's answers were also word for word the same as the built-in guesser's. The guessers are different, but the change was the same, so it does not come from any one guesser. It comes from the part they all share: the model checking a batch of guesses in one step.

## Limits of this report

One phone, one model, one question for each kind of answer.

On the AI chip I ran the whole test a second time, with the setups in the opposite order, because DFlash's win decides what Llama Bro recommends. That second round was recorded only for guessing off, the built-in guesser and DFlash. The main processor ran once. So a gap of a few tenths of a piece a second means nothing.

The test stopped every answer at 256 pieces of words, and every JSON answer was still going when it was stopped, so these figures are for short answers.

The phone's graphics chip was not measured.
