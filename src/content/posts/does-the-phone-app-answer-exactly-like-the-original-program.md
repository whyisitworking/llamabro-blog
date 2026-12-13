---
title: Does the phone app answer exactly like the original program?
description: Llama Bro puts a copy of a well-known program for running AI models inside the app. How I checked, on one phone and a Mac, that it gives the same answers, at the same speed and with the same memory, and the one mistake that check could not catch.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [methodology, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f1
  - docs/research/findings.md#f24
  - docs/research/findings.md#f31
  - research/p0/results/session1.md#p0-session-1-in-process-server-context-h-vs-llama-server-u
  - research/p0/results/session1.md#verdict-d12-passes-on-every-test-run-so-far
  - research/p0/results/session1.md#t3-detail-npu-median-min-max-mtp-off-n4-rounds-mtp-on-n3
  - research/p0/results/session1.md#findings-for-the-design-same-in-u-and-h-so-upstream-behaviour
  - sdk/native/tests/contract/compare.py
derived:
  - { value: "0.8", from: "(12.7 - 12.6) / 12.7 * 100" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It is built on llama.cpp, a free, open-source program that does the work of running a model. llama.cpp comes with a ready-made helper program, called llama-server, that waits for other programs to send it questions and sends back the answers. It is the usual way to use llama.cpp.

Llama Bro does not run that helper as a separate program. On a phone, an app is the wrong place to keep a second program running beside it. So Llama Bro takes the helper's own code and puts it inside the app, where the app can use it directly. I call that the app's version.

That raises a question a reader should ask. If I copied the original's code into something else, how do I know it behaves the same? A copy that answers slightly differently, runs slower, or uses more memory is a worse product, and a hard one to notice. This post is how I checked, and the one mistake that check could not see.

## The short version

- I sent the same 20 requests to the original program and to the app's version. All 20 answers were identical, letter for letter.
- The app's version ran at the same speed. It came within 0.4% slower to 1.8% faster than the original, which is no more than two runs of the original differ from each other.
- It used no more memory: 742 MB at its peak against the original's 744 MB.
- A larger set of checks passed too: 55 of 55 on one AI model, 54 of 54 on another.
- One mistake got past the comparison. Every answer carried a label naming the wrong version of the program. Comparing the two could not show it; a separate test that reads the label did.

## The first test: 20 requests

The test is simple. Take one list of 20 requests, send each to the original program, and send each to the app's version. Then compare what comes back.

The requests are not all plain questions. Some ask for an answer laid out in a fixed format. In some, the model asks the app to use a tool on its behalf. One has a picture in it. Some ask the model to show its working: the notes some models write while thinking through a question, before the answer itself. A copy that is right only for plain questions is not a copy.

"The same" has to mean something exact. I compared the answers character for character: every letter, every piece the program sent back as it wrote, and every number it reported alongside. Close enough would hide exactly the small differences I was looking for.

Before comparing the copy with the original, I compared the original with itself. A phone has more than one chip that can run a model: its main processor, which runs everything else on the phone too, and a separate AI chip built for this kind of work. On the AI chip, the original gave the same answers when I asked twice. Without that, a difference between original and copy could just be the model varying from run to run, and would prove nothing.

This ran on a OnePlus 13 phone, with Qwen3.5 4B, one of the AI models you can download and run on a phone. I ran it on both chips, the main processor and the AI chip. On both, all 20 answers were identical ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f1)).

## Same speed

Identical answers could still arrive slowly. A model reads and writes in small pieces of words, roughly a word or part of one each. I measured two speeds: how fast the model reads a question, and how fast it writes its answer. I did it on the AI chip, with a short, a medium and a long question, and ran each one several times.

In every case the app's version came within 0.4% slower to 1.8% faster than the original. The original varies by about that much from one run to the next, so these are the same speed.

One result nearly fooled me. An early one-off comparison on the main processor made the app's version look 25% slower. The cause was the order: it ran second, on a phone that had already warmed up. Running the two in turn, several times each, made the gap disappear. Because of that, I trust only runs that take turns.

## Same memory

Memory is a quieter way for a copy to be worse, and a phone has little of it. At its peak the original used 744 MB (megabytes, a smaller unit than the gigabytes a phone's memory is sold in), and the app's version 742 MB.

The copy is also small. It adds 1.27 MB to the app. For comparison, the part of the original that lets other programs reach it over a network is 6.25 MB on its own.

## Checking the whole thing, not one case

Twenty requests prove something about those twenty. Llama Bro is also a kit that other people can put inside their own apps, and that kit reaches the same code by its own route. I checked the kit the same way, by sending the same 20 requests through the original program and through the kit. All 20 were identical again, and each side sent back the same 1,174 pieces of answer ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f24)). That one ran on a Mac.

Then I made it all one command. It runs eight checks, from building the kit to running it on the phone, and each compares against the original wherever the original has something to compare to. The largest set of requests goes well beyond the first 20: different ways of asking for a format, using tools, stopping an answer halfway and asking again, and requests that are mistakes on purpose. It passed every request it counted on two models: 55 of 55 on Qwen3.5, and 54 of 54 on Llama 3.2 3B, a second model that lays out a conversation differently. Everything passed on the first full run ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f31)).

A check that never fails proves nothing, so I tried to make one fail. For one of them I broke the app's copy on purpose, and the check failed at its very first case. That is the evidence that it is looking.

## The one thing it could not catch

Every answer the program gives is stamped with a label saying which version of the program produced it. The label is two short codes: a version number, and a code that points to the exact state of the program's code it was made from.

The app's version stamped the wrong label. It named a version from my own project's history, not llama.cpp's. The cause is ordinary. When the program is turned into a working app, the tool doing it asks git for the label. Git is the program that keeps a project's history of changes. The copy of llama.cpp inside my project does not keep its own history, so git answered for my project instead.

The 20-request test could not see this. Both sides in that test are made from the same copy, so both carried the same wrong label, and a comparison of two identical things shows no difference. A test that compares a copy to its original is blind to anything the two share.

A separate test asks for the label and checks it names llama.cpp's own version. It failed with the wrong code, and passed once I fixed the app to give the right one. Anyone who builds llama.cpp from a copy that does not keep its own history has to do the same.

## What this does and does not show

- It shows the app's version behaves the same as the original on the requests I tried, on one phone and a Mac, with two models. It does not show it for every request or every model.
- Not covered yet: two features used for search, which need settings the app's version does not have (turning text into numbers so similar texts can be found, and putting search results in order of how well they match), and checks that run by themselves on every change, which were still to come when I wrote the record. The way the app prepares a conversation before sending it is not tested directly, because that code only runs inside the app; the other checks cover it instead.
- The speed and memory figures come from the first session, on one phone, and each speed is the middle value of three or four runs.

Every change to the kit is checked this way. When I move to a newer llama.cpp, any difference between the two is the list of what changed in llama.cpp and what I need to look at.

## The details, for engineers

The story above is complete without this section. These are the exact figures.

- **Setup of the first test.** OnePlus 13 (SM8750, Hexagon v79, Android 16), charging. llama.cpp b12052, built with the `arm64-android-snapdragon-release` preset, the same build tree for both. Qwen3.5-4B Q4_K_M, and an F16 mmproj for the image request. Flags identical for both: `-c 16384 -t 6 -tb 6`. CPU used `-dev none -ngl 0`, NPU used `-dev HTP0 -ngl 99`, all 34 layers on the NPU, 2.86 GB of weights. Both sides started with upstream's default of 4 slots and unified KV.
- **T2, output.** 20/20 byte-identical on CPU: content, reasoning, tool calls, JSON schema, image, logprobs, completion tokens and token ids. On the NPU the original against itself was also 20/20, and original against in-process was 20/20.
- **T3, speed (NPU, medians).** Multi-token prediction (MTP) off, 4 rounds:

  | Prompt tokens | Prefill t/s original | Prefill t/s in-process | Decode t/s original | Decode t/s in-process |
  |---|---|---|---|---|
  | 564 | 724 | 730 | 13.9 | 14.0 |
  | 2368 | 835 | 836 | 14.3 | 14.4 |
  | 9883 | 717 | 719 | 12.4 | 12.6 |

  With MTP on, 3 rounds, the same comparison held: decode 16.2 against 16.4, 13.6 against 13.6, and 12.7 against 12.6. The test was stopped after round 3 of 4 to save time. The -0.4% to +1.8% range is the record's; worked from the rounded medians shown here, a cell can look a little wider (12.7 against 12.6 is -0.8%).
- **T4, memory (NPU).** Peak 744 MB original and 742 MB in-process with MTP off. With MTP on, 891 and 889 MB.
- **Size, T1.** The in-process layer adds 1.27 MB stripped. llama-server's HTTP layer is 6.25 MB.
- **T7, cache.** 13/13 turns with identical `prompt_n` and `cache_n` counts and identical answers.
- **The 20-request contract test.** `sdk/native/tests/contract/run.sh`: the same 20 requests through host `llama-server` and the C API, same tree, same flags. 20/20 identical, all status 200, 1,174 chunks on each side.
- **The one-command check, `sdk/scripts/check.sh`.** Eight checks: build, native (21/21), contract, tools-ui (400 seeded random message lists, golden unchanged, Kotlin replay 400/400), jvm (83/83), e2e (17/17 identical, cache counters included), aar (names, exports, 16 KB alignment) and device. The contract set is described in the record as 57 requests, with 55/55 and 54/54 counted as passes; the record does not say why the counts are lower than 57. The image requests were left out for Llama 3.2 3B. In the comparison script as it stands now (`compare.py`), requests marked `compare="skip"` because their output depends on timing (a cancel, `/slots`) are run but not counted, which would account for two; that list has grown since, so this is a likely reading, not the record's. `/props` is identical apart from `media_marker`, a random value per process.
- **Fixed on the test side.** Tool-call ids are random in non-streamed bodies too, so they are ignored there as in streams. A request with an unknown role is not an error in llama-server, so such cases now fix the seed.
- **The mutation run.** The golden test fails at case 0 when the port treats an empty compaction node as a boundary.
- **Build info.** llama.cpp's `cmake/build-info.cmake` runs `git` in the source directory. The patched copy is not a repo, so git answered for the enclosing repository and `/props` `build_info` and every `system_fingerprint` said `b34-e677346` instead of `b12052-84d9ce0`. `sdk/native/CMakeLists.txt` now points `GIT_EXECUTABLE` at a generated stand-in that answers with the submodule commit (read from `.lb-stamp`) and the build number. The host test `props_build_info_names_llama_build` was red with `b34-e677346` and green with `b12052-84d9ce0`.
- **T5, cancel (NPU).** Cancelling while the model was writing freed the slot in 136 ms (original) and 64 ms (in-process). Cancelling while it read a long question took 1.67 s and 2.10 s, one run each, because the server checks for a cancel only between batches of up to 2048 tokens. That delay is its own story.

The code and the checks are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
