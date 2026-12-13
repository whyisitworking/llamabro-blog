---
title: One reply in six came out different, and in 28 more runs I could not make it happen again
description: My phone app has a faster way of getting an AI model to write its answer, and it should never change the answer itself. Once, it did. I asked the same question 28 more times, in two different ways, and it never happened again. What I tried, and why I left the question open.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [NPU, methodology, testing]
sources:
  - docs/research/findings.md#f95
  - docs/research/findings.md#f98
  - docs/research/findings.md#f99
  - docs/research/findings.md#f73
  - research/p3/f95-dflash-repeat/README.md#method
  - research/p3/f95-dflash-repeat/README.md#result
  - research/p3/f95-dflash-repeat/README.md#notes
  - docs/decisions.md#d41
derived:
  - { value: "34", from: "6 + 28" }
  - { value: "10", from: "6 + 4" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, with nothing sent over the internet, and the kit other apps can use to do the same. It has a faster way of writing an answer: a second, smaller AI model guesses the next few words, and the main model checks the guesses. That should make the answer arrive sooner without changing a single word of it. Once, in a test, the words did change. Then I could not make it happen again.

I still do not know why, and I did not want to close the question with a guess. This is what I tried and what I wrote down.

## The short version

- I asked the model the same question six times, set up so it should give the same answer every time. Five answers were right. One was different from a certain point to the end.
- The odd one was the first run after I had installed the app afresh on the phone.
- I asked the same question 28 more times, in two different ways, including straight after fresh installs. Every answer was right.
- I have three guesses at the cause and have tested none of them. So the honest status is: it happened once, and I cannot say why.

## What the faster mode is

A model writes its answer in small pieces, each roughly a word or part of one (engineers call them tokens). Normally it writes one piece at a time.

The faster mode is called DFlash. A small second model, which I will call the guesser, suggests the next several pieces. The main model checks them all at once and keeps the ones it would have written anyway. Because every guess is checked, the answer should be exactly what the main model would have written alone. Only the speed should change. This test checks that promise.

On my phone, a OnePlus 13, with Qwen3.5 4B, one of the AI models you can download and run on a phone, running on the phone's AI chip (a part of the phone built for this kind of work), the speed-up was large for one kind of answer: the neat, labelled lists that programs read rather than people. Those came out at 32.6 to 36.0 pieces a second with DFlash, against 14.6 to 14.9 without it. Ordinary sentences came out slower with it ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f73)).

## The test

A model normally makes some of its choices at random, so asking twice gives two different answers. That can be switched off, and then the same question gives the same answer every time, down to the letter.

With that switched off, the test gives the model a long passage about my project and asks for a list of certain things it mentions. It compares the answer with a correct answer saved earlier. That correct answer came from llama.cpp, the free, open-source program that does the work of running the model. My app is built on it, with changes of my own, so I call the unchanged one "the original program". If one letter differs, the test fails.

All the runs of my app in this post used a copy of it made only for running tests. I will just call it my app.

## The one run that failed

I ran the test six times in a row. Five answers matched the correct one exactly. The first did not. It came right after I had removed my app from the phone and installed it again.

What you would have seen: the two answers were the same up to one point. There, the correct answer had a short note pointing to another file, and the phone's answer had a line of setup instructions instead. From there to the end, every word was different ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f95)). Earlier runs of the same test had all matched.

My first guess was that the phone's AI chip, which does the main model's work, had for some reason worked something out slightly differently that one time, and that my code was not to blame. That was a guess, and the tests that followed did not support it.

## Trying to make it happen again

**Test one: the original program.** I ran the original program on the phone by itself, in the same faster mode, with the same question and settings like my app's. I started it fresh 8 times and asked 3 times each: 24 answers. Every one matched the correct answer exactly ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f98)).

That test had a gap. The original program is started by typing a command on the phone, so nothing is installed before it runs, and a run right after an install was exactly when the odd answer came.

**Test two: my app, after fresh installs.** So I wrote a script that, four times over, removed my app from the phone, copied the model files back on, installed the app again and ran the test. Each run was the first after an install, like the odd one. All four matched exactly ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f99)).

That is 28 more runs with no difference.

```sketch
kind: flow
alt: In six runs of the app's test, one answer differed. Then 24 of 24 answers from the original program and 4 of 4 from the app after fresh installs matched.
caption: The same fixed question on a OnePlus 13, in three test setups, in the order they were run.
steps:
  - { label: The app's test, note: 1 of 6 differed, tone: warm }
  - { label: The original program, note: 24 of 24 matched }
  - { label: The app after fresh installs, note: 4 of 4 matched }
```

Added up, that is one different answer in 34. I do not put it that way, because the 34 were not the same experiment: 10 ran in my app and 24 in the original program. The fair way to say it is one in six, then none in 28 more.

## What I did not conclude

When a fault will not come back, the easy move is to name the likeliest cause and call it fixed. I did not, for two reasons.

First, my first guess lost. If the AI chip were the cause, the original program, using the same chip in the same mode, should have gone wrong too. In 24 answers it did not. That does not clear the chip, but it is no longer the obvious suspect.

Second, I have three guesses and no test of any of them:

- **The first use after an install.** The first time a newly installed app runs a model on the phone's AI chip, the phone has to work out how to run that model on the chip. The odd run was the first after an install, so that had just happened for the first time.
- **The guesser had been started before.** In those six runs, the test had already started the guesser once, as an earlier step. In the earlier runs that all matched, that earlier start had not happened.
- **A tie.** When the main model checks a guess, two possible next pieces might come out exactly equally likely, and a tie is a place where the choice could go either way. My notes list this as possible and go no further.

The next test I wrote down: run my app's test right after a fresh install, both with and without that earlier start of the guesser. Test two covered the first half, because in three of its four runs the earlier start did happen ([the experiment's results](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p3/f95-dflash-repeat/README.md#result)). The other half has not been run. So the question is open. The test passes, so I did not hold up the rest of my work for it, and my notes say so.

## What my notes keep about a fault that will not repeat

1. **The odd result itself:** where the two answers differ, and the phone's record of the runs that passed.
2. **How often, out of how many:** once in six, then not again in 28 more, with each setup named.
3. **The attempts to make it happen again:** first the original program, then my app after fresh installs.
4. **What each attempt did not cover:** the original program never had a fresh install, and the next test was built to cover that.
5. **An open status, not a guess:** three possible causes, none tested, and the next test named.
6. **What to save if it comes back:** that run's result file and the phone's record of it, to compare with the first.

## The details, for engineers

The story above is complete without this section. These are the exact settings and figures.

- **The phone and model.** OnePlus 13, running on the NPU (Hexagon v79), Qwen3.5 4B, with the DFlash draft (`Qwen3.5-4B-DFlash-Q8_0.gguf`). DFlash needs extra memory ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f73)).
- **The settings.** `ContextSize.Fixed(8192)`, `Speculative.DFlash()`, seed 42, temperature 0. Upstream's flags were `-dev HTP0 -ngl 99 -c 8192 -np 1 -b 512 -ub 512 --cache-ram 1024 --ctx-checkpoints 8 --load-mode none --fit off -md Qwen3.5-4B-DFlash-Q8_0.gguf --spec-type draft-dflash --spec-draft-n-max 15 -fa on`, with `cache_prompt` false and thinking off.
- **The earlier loads.** Each of the six runs followed an `Auto` load of the same model with the draft (16,384 tokens) and one without. In the earlier matching runs, including four full `check.sh --device` runs, the `Auto` load with the draft had been refused, so the fixed DFlash load was the first draft load in the process.
- **The test.** `DflashDeviceTest` in the hexagon test APK, which asserts that the reply equals upstream's. The prompt is the first 2,048 tokens of a project text, with a request to list every backend as a JSON array.
- **The odd run.** It differed at one token: `"cmake_flag": "-DGGML_BLAS=ON -DGGML_BLAS_VENDOR=BLIS"` where upstream had `"[See BLIS.md"`. The five runs after it matched, with `draft_n` 435 and 32.6 to 33.2 tokens a second.
- **Upstream run.** `llama-server` build b12052, 8 fresh starts, 3 asks each. Every ask: `draft_n` 435, 225 accepted, 31.8 to 32.8 tokens a second writing, 565 to 604 reading. The phone's thermal status was 2 to 3. The script waits for status 2 or lower before a load, and does not start one at status 3 or higher.
- **SDK runs.** Four trials, each after `uninstall`, a fresh push of the model files and a Gradle install of the test app. All passed, with `draft_n` 435, 32.7 to 33.5 tokens a second writing, and `MemAvailable` of 6.9 to 8.1 GB before the load and 1.3 to 1.5 GB after the reply.
- **The three candidates.** The first NPU graph build after an install; an earlier draft load in the same process; numeric ties in acceptance.
- **Discarded attempts.** A first upstream launch overlapped a second copy of the script on the same phone and port, and its output was garbled. A first SDK attempt never started Gradle (wrong wrapper path), so its printed results were stale files from an earlier run. Both were thrown away, and the script now deletes old result files before each trial.
- **A separate, repeatable difference.** Replies with any drafter on differ from replies with it off at the same two places on the NPU, every time, and DFlash's replies are identical to those of another drafter, MTP. That comes from how the main model checks guesses in batches, not from the draft ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f73)). It is not the one-off in this post.
- **Kept and not kept.** The four SDK logs and result files are in the repo. The upstream run's output and replies were not kept, nor was the reference reply, so that script cannot be re-run without regenerating it ([the experiment's notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p3/f95-dflash-repeat/README.md)).

DFlash ships as an opt-in, not a default ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d41)). The code and all of these scripts are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
