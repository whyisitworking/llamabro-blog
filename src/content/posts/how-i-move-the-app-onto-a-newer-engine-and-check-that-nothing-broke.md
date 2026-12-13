---
title: How I update the program under my app and check that nothing broke
description: Llama Bro, my app for running AI on a phone, is built on a free program called llama.cpp that other people write. I moved it to two newer versions of that program in eleven days, 500 changes in all. How I check the app still gives the same answers, which of my own fixes I could throw away, what I did not time again, and one surprise.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [methodology, llama.cpp, testing, Llama Bro]
sources:
  - docs/research/findings.md#f180
  - docs/research/findings.md#f218
  - docs/decisions.md#d137
  - docs/decisions.md#d256
  - docs/research/findings.md#f153
  - docs/research/findings.md#f162
  - sdk/native/patches/README.md
  - CONTRIBUTING.md#upgrading-llamacpp
  - docs/research/findings.md#f149
  - docs/decisions.md#d262
derived:
  - { value: "11", from: "30 - 23 + 4" }
  - { value: "500", from: "174 + 326" }
  - { value: "7", from: "6 + 1" }
  - { value: "4", from: "6 - 2" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, with nothing sent over the internet, and the kit other apps can use to do the same. Under it sits llama.cpp, a free, open-source program that does the work of running a model. Llama.cpp is not mine, and its developers change it all the time. Every so often I move Llama Bro onto a newer version of it, to get their fixes and their speed.

That is the risky part of the job. A person who uses the app should notice nothing except that things got better. I moved twice in eleven days, onto the versions llama.cpp released on 23 November and 4 December. The first brought 174 separate changes by its developers, the second 326. This post is how I check that none of those 500 changes broke something I rely on, what I was able to delete from my own code afterwards, what I do not check again, and one odd thing I found along the way.

## The short version

- I keep a list of 76 test questions. For each one, I compare what the original llama.cpp answers with what my app answers. After both updates they matched on every one, on my Mac and on the phone's AI chip.
- Llama Bro carries a handful of small fixes of its own to llama.cpp. At each update I ask of every one whether the original now does the same thing by itself. Three could be thrown away like that, so the app now carries fewer of them.
- I write down what I did not measure again. After the second update that includes every speed.
- On the way I found that telling the AI to use one particular tool does not make it use only that tool. The original program behaves the same, so that is how this AI model is, and not a mistake in my code.

## Why a newer version is a risk

The new version is not something I wrote, and 174 or 326 changes are far more than I can read one by one. What I can do is ask the same questions of the old and the new version and see whether the answers change. If I have a long list of questions that covers what the app depends on, then any change that matters should show up as an answer that differs.

## The 76 test questions

llama.cpp comes with a program called llama-server, which other programs can send questions to. Llama Bro does not run that program separately. It takes the program's own code and puts it inside the app. I explained that, and how I know the app's copy answers like the original, in [an earlier post](/blog/does-the-phone-app-answer-exactly-like-the-original-program/). The test list works the same way: a set of questions, each with its settings, and a rule that the app must give exactly the same answer as the original program to each one.

After each move to a new version I go through that list of 76 again. I send each question to the original program, made from the new version, and to the app, then compare the answers. I do this twice: once on my Mac computer, and once on a phone, a OnePlus 13, using its AI chip. That is the chip in the phone built for running AI models, separate from its graphics chip and its main processor. On both, every answer from the app has to be the same as the original's.

After the first update, with an AI model called Qwen3.5 4B, all 76 answers were identical on the Mac. Two other models, one of them made for audio, matched on every question they were run on. On the phone's AI chip all 76 matched as well.

After the second update the Mac and the phone's AI chip again matched on all 76.

The list is only one of the checks. The same script also runs the app's own small automatic tests, a test that starts a model on the phone, and a check that a few things the app produces, such as the text of its chat page, are the same as a copy saved earlier. If one of those changes after an update, the difference shows me something llama.cpp changed that a person using the app would see, and I read it before I accept the new copy.

### When the original changes its own answer

There was one result in the second update that a weaker check would have hidden. Two tests that run a model on the phone's AI chip compared the app's answer with an answer from the original that I had stored earlier, and both failed. The stored answers were from the first update.

The test that decides who is right is to run the original program by hand, on its own, with the same settings and the same questions, on the new version. It gave exactly the app's new answers. One of them is a short story the model writes, limited to 16 pieces of words. (A model reads and writes in small pieces, each roughly a word or part of one, called tokens.) That story now starts with "The fog rolled in off the Atlantic".

So the app had not drifted away from the original. llama.cpp's own new version gives a different answer on the phone's AI chip, because it does the chip's arithmetic in a different way. I stored fresh answers from the original at the new version. Whether the new answers are better or worse than the old ones I have not yet measured. That is a step of the update I had not reached. The comparison cannot tell me an answer is good, only that the app and the original agree.

## Checking my own fixes

Llama Bro changes llama.cpp's code in a few places. Each of these changes is called a patch: a small file holding the change, which is applied to llama.cpp every time the app is made from its code. The patches live in [one folder with one table](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/native/patches/README.md). For every patch the table says why it exists and, in a last column, when it can be thrown away: the thing that would make it unnecessary, such as the original having fixed the same problem.

At every update the first step is to read that column, patch by patch, and ask whether that thing has now happened. If llama.cpp's code has moved so that a patch no longer fits, making the app fails, so I find out about those. A patch that still fits but no longer does anything would go unnoticed, which is why I check each one against its reason and not only by whether the app can still be made ([the steps I follow](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/CONTRIBUTING.md#upgrading-llamacpp)).

This is the full effect of the two updates on the patches:

```sketch
kind: bars
alt: The number of patches Llama Bro applies to llama.cpp went from 7 before the first update, to 6 after it on 23 November, to 4 after the second on 4 December.
unit: patches
caption: Patches Llama Bro applies to llama.cpp each time the app is made.
bars:
  - { label: Before the first update, value: 7, tone: soft }
  - { label: After the first update (23 November), value: 6, tone: soft }
  - { label: After the second update (4 December), value: 4, tone: warm }
```

Later on 4 December I added one new patch, for an unrelated fault with a different model. A fix for it has been offered to llama.cpp's developers but not yet accepted, so the table now lists five.

### The first update removed one

I had a patch for a fault in one family of models, called LFM3. As a chat goes on, a model can keep in memory what it has already read, and skip reading it again for the next message. That saves time. On these models the original's rule for when to keep it said no every time. So each new message made the model read at least the whole previous message again, and in a chat of short messages the whole conversation, from the beginning. With my patch, the fourth message of a test chat took 149 ms (thousandths of a second) to read instead of 1,815 ms, on a Mac.

llama.cpp's developers then fixed the same fault themselves. Their fix uses a different rule in a different place, so I did not assume it was the same. The two rules agree for every model I offer in the app, and the tests that fail when there is no fix at all passed without my patch. The patch is gone.

### The second update removed two more

One patch made the phone's AI chip faster at reading a long instruction, in a mode where the model guesses a few pieces of words ahead and then checks its guesses. In the new version, llama.cpp no longer goes through the part of its code that the patch changed. It does that job another way. An earlier measurement on the phone, of a trial version of that new way before llama.cpp adopted it, found it faster than my patch; I have not timed it again in the new version. The patch still fitted, and nothing complained, but it could no longer do anything. Deleting it was the right move even though nothing forced me to.

The other patch was about clutter. A phone keeps a log, a running list of messages that apps write for their developers to read. While a model was being started on the AI chip, a piece of software from the chip's maker wrote about 82,000 error messages to that log in a few seconds. That was so many that the phone began throwing away the app's own messages as well, including the one that says the model is ready. My patch stopped that. The new version of llama.cpp now does the same thing itself.

## What I do not measure again

An update changes how fast the app runs as well as what it answers. Timing everything again on the phone takes a long time, and I do not pretend it has been done.

After the first update I had not measured again the speed gain of one of my patches, nor the effect of several changes the original made to the code for the graphics chip and for the main processor. After the second I wrote down that I had measured no speed again at all, and that four things are still to time: the new starting settings of the AI chip, how often the app asks the chip whether its work is done, and guessing ahead on the AI chip and on the graphics chip.

There is one speed number from the second update, because one test needs it. In a speech test, where the app reads a passage aloud, the phone made 19.12 s of speech in 11.45 s. That is 1.67 times faster than the speech takes to play. After the first update the same test gave 1.91 times. Each is one run, and I did not control how hot the phone was, so I do not call the drop a slowdown. A speed measured on one version does not carry over to the next until it is measured again. Writing the list down means anyone reading my records can see which of my claims are about the old version and which about the new.

## One thing found on the way: naming a tool does not force it

An app can offer the AI model tools, for example one that looks up the weather and one that tells the time, and the model can ask the app to use them. The app can also say which tool the model must use. Llama Bro's kit for other apps, called the SDK, has a setting for that, the tool choice. It can mean "use any tool" or "use this one".

The new version of llama.cpp changed what it does when one tool is named: it now reads it as "a tool must be used, and only this one". So I tested it. On the Mac, I used Qwen3.5 4B with its randomness turned off (a setting called temperature, set to 0), so it gives the same answer every time. I asked "Tell me something about Cairo." and offered it both tools:

- With thinking on, which is the model's default, the model first writes out some reasoning to itself and then answers. Neither "a tool must be used" nor naming a tool made it use one. It reasoned, then answered in plain sentences.
- With thinking off, both settings made it ask for two tools, the weather and the time. Naming the weather tool did not narrow it to that one.

The app and the original gave the same answers (this was one of the 76 test questions), so the app asks for what llama.cpp offers, and llama.cpp does not enforce it on this model. I changed the note that explains the tool choice setting to developers using the SDK. It said "Call this tool". It now says what the SDK asks for, and it points to the record of this test ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f218)).

I tested one model, one question and one way of asking. A different model may use only the tool it is told to. The lesson I take from it is a smaller one: the 76 test questions show that the app answers like the original, and a feature can match the original and still not do what its name says.

## The details, for engineers

This section is for anyone who wants the build numbers and the exact conditions. The story above is complete without it.

- **The pins.** The two versions are llama.cpp builds b12653 and b12979. b12653 is `7d9b931df`, upstream's tag of 2026-11-23, 174 commits after b12479. b12979 is `c59af87cb`, the tag of 2026-12-04, 326 commits after b12653 ([the first decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d137), [the second](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d256)). I chose b12979 over b12977, the last tag before upstream split ggml-opencl by operation.
- **Patch 0004** (dropped at b12653). Upstream #32434 (`52975342f`) gives `server_prompt::get_reuse` an `n_swa_reuse` of 0 for recurrent and hybrid models, where 0004 passed 0 for memory that cannot be partly removed. The 0004 "drop when" named `get_reuse`'s threshold, which was unchanged: the fix sits at the call, so reading the condition literally would have kept the patch. The five `hybrid_swa_cache_*` native tests, which fail without the fix, pass without 0004 ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f153)).
- **Patch 0001** (dropped at b12979): Hexagon's fast delta-net kernel only ran at K == 1, and the patch let it take longer batches with MTP. Every gated delta-net call now passes K = 1 (`src/models/delta-net-base.cpp:36`, `:268`), and with MTP Qwen3.5's delta-net replays the kept tokens instead (#31669, `src/llama-context.cpp:193-194`), It still applied; it could not take effect. On the phone, the open PR's head gave 847 t/s NPU prefill with MTP against 672 t/s with 0001's gate, measured before the PR merged and not re-measured at b12979 ([the measurement](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f149)).
- **Patch 0007** (dropped at b12979): `dspqueue_read` with a zero timeout logged an error for every empty poll, and a zero-timeout read now goes to `dspqueue_read_noblock` wherever the symbol loaded (`ggml-hexagon/htp-drv.cpp:190-191`). The patch no longer applies. The 82,000 lines came from `libcdsprpc` ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f162)).
- **Still carried**: 0002 (an ARM BF16 dot product, upstream #30432, still open), 0003 (a hook to stop a load, which the server still lacks), 0005 and 0008 (LFM3-Omni's speech). They apply unchanged at b12979. Patch 0009, upstream's open #30722 for Gemma 4's schema grammar with thinking off, was added the same day ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d262)).
- **The contract** is the list of 76 test requests. At b12653 on the Mac: 76/76 identical on Qwen3.5 4B with its projector (the picture-reading part), 75/75 on Llama 3.2 3B, 12/12 on upstream's audio test model.
- **The gate.** `sdk/scripts/check.sh` on the host, every step PASS: build, native, the contract, server-contract, tools-ui, cformat, hub-golden, api, quality, lint, jvm, e2e, aar and scripts. On the phone, `--device`: the device contract 76/76 identical on `HTP0`, every module's tests, acceptance full 30 of 31 (the 31st is a tolerated known failure), the cpu, gpu and noskel builds 5 of 5, and the three minified builds each load a model. The OnePlus 13's thermal status was 0 at the start.
- **NPU output change.** `GGML_HEXAGON_MM_SELECT=2` or `GGML_HEXAGON_OPLOWER=0` on its own brings b12653's story back, and `GGML_HEXAGON_FA_SELECT=2` does not. Hexagon 2.0's 8-bit matmul and f16 lowering are therefore what changed NPU greedy output. NPU polling is also new underneath `npuPolling = false`: upstream now polls up to 50 ms before blocking when `GGML_HEXAGON_OPPOLL` is unset, and b12653 blocked.
- **What the bridge copies is checked by a diff, not by the contract.** The code the bridge copies or ports (`server.cpp`'s `ex_wrapper` and `server_prepare_params`, the backend loader, `is_audio_file`) was compared between builds. At b12979 it was unchanged.
- **Tool choice.** Upstream's reading comes from #31564 (`common/chat.cpp`); the contract case is `x-12-tool-choice-named`, SAME, and `ToolChoice.Required` and `ToolChoice.Function` ask for what upstream offers.

The code is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
