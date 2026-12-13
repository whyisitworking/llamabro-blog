---
updatedDate: 2026-12-13
sources:
  - docs/research/findings.md#f68
  - docs/research/findings.md#f67
  - research/p2/mtp/README.md#method
  - research/p2/mtp/README.md#result
derived:
  - { value: "1.5", from: "21.7 / 14.4" }
asides: []
---

## How to read this report

An AI model writes its answer one small piece at a time. Each piece is roughly a word or part of one, and is called a token. Normally every piece takes one full turn of work by the model. Guessing ahead is a trick to skip some of those turns. A small extra part of the model guesses the next few pieces, and the model then checks all the guesses in one turn. Every right guess saves a turn. Every wrong guess is thrown away, and the time spent on it is lost. In the project's notes the trick is called MTP, short for multi-token prediction.

I tested one phone, a OnePlus 13, an Android phone, and one model, Qwen3.5 4B. That is one of the AI models you can download and run on a phone; "4B" means it is made of four billion numbers. A phone has three chips that can run a model: the phone's AI chip, its graphics chip and its main processor. This report uses two of them. In the report's rows they are labelled NPU (the AI chip) and CPU (the main processor).

Each row is one chip writing one kind of text, with guessing off, guessing 3 pieces ahead, or guessing 4 pieces ahead. The number to read is writing speed: how many pieces of words appear each second, so a bigger number means the answer comes out faster. Each figure is the median of three rounds, meaning the middle one of the three results.

To run the model I used llama.cpp, a free, open-source program that does the work of running a model. [Llama Bro](/projects/llama-bro/), my app for running AI models on Android and the kit other apps can use to do the same, is built on it. For this test I did not go through Llama Bro. I used a ready-made program that comes with llama.cpp, which runs on the phone, takes a question and sends back the answer, because that was where guessing ahead could be switched on.

## What to look at

**On the AI chip, the same trick helps one kind of text and hurts another.** The two kinds of text were ordinary prose, and JSON, a rigid format that apps use to pass information to each other. Writing JSON went from 14.4 pieces a second to 21.7 with 4 guesses ahead, about 1.5 times as fast. Because JSON is so predictable, 84 to 88% of the guesses were right (the two figures are for guessing 4 and 3 ahead). Writing prose went from 14.7 pieces a second to 11.6, which is 21% slower, and only 32 to 44% of the guesses were right.

**On the main processor, good guesses do not pay.** The main processor guessed JSON about as well as the AI chip did, 85 to 88% right, yet it gained almost nothing: 9.5 pieces a second became 10.2. For prose it was much worse: 9.6 fell to 5.5. On this chip, checking four guessed pieces in one turn took nearly as long as writing four pieces one at a time, so there was no time left to save.

**The AI chip also takes in the question more slowly.** Before the model writes, it reads your whole question; this test used a long one. With guessing switched on, the AI chip read it 5 to 13% more slowly, for example 736 pieces a second instead of 842 for the first question after the model was started. The reason is that the extra guessing part has to read the question too.

## What not to conclude

- It is not "guessing ahead is good" or "guessing ahead is bad". It depends on what the model writes, and on the chip. A chat app's answers are mostly prose, so I chose to leave guessing off in Llama Bro unless an app asks for it. An app whose answers are mostly JSON, such as an assistant that hands its answers to other apps to act on, should switch it on for the AI chip, with 4 guesses ahead.
- A model does not always pick the likeliest next piece. By default it picks among a few likely ones, with a little chance involved. The report's prose rows use those default settings. The JSON rows use the strictest setting, which always takes the likeliest piece. I also ran the other two mixes, and they point the same way: prose with the strictest setting is still slower with guessing on, and JSON with a little chance allowed reaches 21.9 pieces a second on the AI chip.
- There are no figures for the graphics chip because guessing ahead made the program crash on it, in all five rounds of an earlier test. With guessing off, the same test ran without a problem. The crash is in llama.cpp's own code for the graphics chip, not in anything I wrote.
- One model, one phone, three rounds. On the AI chip each setting varied by less than 1 piece a second between rounds, so the differences there are real. The main processor's figures were less steady in an earlier run, so I would trust the AI chip's rows more.
- The program can only switch guessing on or off when the model is started, not for each answer. So an app has to choose once, before the first question, rather than turning it on only for the answers that would benefit.

## The details, for engineers

The report is complete without this section. The model file is Qwen3.5-4B-Q4_K_M (Unsloth's, with the MTP layer). The program is llama.cpp's llama-server, run on the phone, from llama.cpp b12052 plus the delta-net patch, with the SDK's settings and a context of 8,192 tokens. Each request is a 2,048-token prompt and a reply of up to 256 tokens through `/v1/chat/completions` with thinking off, seed 42; the arms (off, draft 3, draft 4) are rotated between rounds. Prose uses the model's default sampling; JSON uses greedy decoding. The two other mixes are prose with greedy decoding and JSON at temperature 0.2, top-p 0.95, top-k 20. The prompt-reading drop is attributed in the notes to the draft context processing the prompt as well. The per-request switch is unavailable because llama-server's `speculative.*` request fields are compiled out, so MTP is a load-time setting. The graphics-chip crash, from the earlier five-round test, is in ggml-opencl.
