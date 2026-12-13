---
title: Letting a phone's AI guess ahead made a code edit about nine times faster
description: When an AI's answer mostly repeats what you gave it, as when it hands back a file with one small change, it can guess its next words by copying from your text. With that switched on, plus a second way of guessing that some AI models come with, a phone wrote that kind of answer about nine times faster. It does not help ordinary writing, and in some cases it makes answers slower.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [speculative decoding, NPU, Llama Bro]
sources:
  - sdk/README.md#faster-chips
  - docs/research/findings.md#f72
  - docs/decisions.md#d35
  - BENCHMARKS.md#drafting
  - research/bench/README.md
  - research/bench/results.json
  - research/pf/ngram/results.md
derived:
  - { value: "9", from: "156 / 17.4" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, with nothing sent over the internet, and the kit other apps can use to do the same. This note is about a way to make the phone write one kind of answer much faster: an answer that mostly repeats what you gave it. My test was a piece of computer code handed back with one name changed throughout. Almost every word of the answer is already in the request.

An AI model writes its answer in small pieces, each roughly a word or part of one. These pieces are called tokens, and how many of them appear each second is how fast the answer arrives on screen.

My phone is a OnePlus 13. The model was Qwen3.5 4B, one of the AI models you can download and run on a phone ("4B" means it is made of four billion numbers). A phone has three chips that can run a model: its main processor, its graphics chip, and a chip built for AI work, which I call the AI chip. On the AI chip, with two kinds of guessing switched on, the code answer came out at 156 pieces a second. With neither, it came out at 17.4. That is about nine times faster.

## How the guessing works

A model normally writes one piece at a time, and each piece takes a full round of the model's work. That is the slow part.

The trick is to guess several pieces ahead, then have the model check all the guesses in one round. Right guesses are kept, so the answer arrives sooner. Wrong ones are thrown away. Because every guess is checked, the answer should be the one the model would have written anyway. There is one small exception, in "Same answer, only quicker" below.

The usual way to get guesses is a second, smaller model. The first kind of guessing here needs none. It looks at the last few pieces the model wrote, finds the same few earlier in your request or in earlier answers, and guesses that what came next there will come next again. In a code edit, nearly everything the model writes is copied from what you gave it, so these guesses are nearly always right.

The second kind is called MTP, short for multi-token prediction. Some models, Qwen3.5 among them, come with a small extra section that guesses the next few pieces itself. When the copying finds nothing to copy, this second kind does the guessing instead.

An app built on Llama Bro switches both on with one line of code, when it first gets the model ready to use. It cannot change them for a single question after that. The exact line is in the last section.

## Same answer, only quicker

With only the copying switched on, the answer was word for word the same as with no guessing, in every test I ran, on the AI chip and on the main processor.

With MTP added, an ordinary written answer, or an answer in JSON (a tidy text format that apps use to pass information to each other), can come out slightly different from the one without it, though it reads just as well. That is the exception. In my earlier test with both on, the code edit stayed exactly the same.

## When to leave it off

- **Ordinary writing.** Nothing in it repeats, so the copying never guesses, and the speed is the same as without it. MTP, though, makes ordinary writing slightly slower on the AI chip. So for an app that mostly writes ordinary answers, leave both off.
- **The main processor, for answers that repeat only some of the request.** An example is an answer that quotes a few sentences from it, or fills in JSON. On the main processor, these came out 10 to 15% slower with the copying on. When a long guess is only half right, checking it costs the main processor more time than the right half saves. On the AI chip, the same guesses paid off.
- **The graphics chip.** With any guessing switched on, the program that runs the model on the graphics chip crashes. So when either kind is on and Llama Bro picks a chip by itself, it leaves the graphics chip out.

So I would turn it on only when your app mostly produces edits, rewrites or quotes of what it is given. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f72) has the other cases, and the kit's [faster chips section](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#faster-chips) has the setup.

## The details, for engineers

Everything above is the whole story. This section is the exact setting and test, for anyone who wants to use it or check it.

- **The setting.** In the Kotlin SDK, both kinds are chosen in one load setting, so it is fixed when the model is loaded and cannot change per request. This is the line from the SDK's README:

  ```kotlin
  llama.loadModel(ModelSource.file(path)) { speculative = Speculative.Ngram(then = Speculative.Mtp(draftMax = 4)) }
  ```

  `Speculative.Ngram()` is the lookup guessing; `then = Speculative.Mtp(draftMax = 4)` adds MTP behind it, used whenever the lookup finds nothing to copy. The 156 tokens a second figure is with both on. `Speculative.Ngram()` on its own is the lookup alone, and it is the one to use off the NPU, where MTP gains nothing.
- **The test.** Rename a function in a Kotlin file and return the whole file, with the reply capped at 256 tokens. That reply is almost all copied from the request, which is where the lookup helps most. It is one phone, one model and a single run of each.
- **The GPU.** With either kind of speculative decoding set, the SDK's automatic choice of backend skips the GPU, because any drafting makes the GPU backend crash.
