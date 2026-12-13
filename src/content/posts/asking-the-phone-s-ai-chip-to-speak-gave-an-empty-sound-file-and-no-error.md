---
title: Asking the phone's AI chip to speak gave an empty sound file, and no error
description: Llama Bro can read text aloud with an AI model on your phone. On the phone's chip built for AI work, every request came back at once with a sound file that held no sound. Here is why, how I made it speak, and how my first fix turned out to be quietly moving work off that chip.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [NPU, voice, llama.cpp]
sources:
  - docs/research/findings.md#f155
  - docs/research/findings.md#f154
  - docs/research/findings.md#f156
  - docs/decisions.md#d86
  - docs/decisions.md#d90
  - docs/decisions.md#d111
  - docs/decisions.md#d259
  - research/ph/speech-output/results-2026-11-16.md
  - research/ph/speech-output/results-2026-11-16.md#why-the-npu-gives-empty-audio-and-a-fix-2026-11-16-w9
  - research/ph/speech-output/stages-2026-11-17.md#results-ms-per-frame
  - research/ph/speech-output/stages-2026-11-17.md#listening
  - research/ph/speech-output/upstream-issue-hexagon.md
  - research/ph/speech-output/upstream-issue-hexagon.md#version-and-setup
  - research/ph/speech-output/upstream-issue-hexagon.md#what-happens
  - sdk/native/patches/README.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for running AI models on an Android phone itself, with nothing sent over the internet. One thing a model can do there is speak: you give it some text, and it hands back a sound file of the text read aloud.

A phone has several chips that can do a model's arithmetic. One of them is built for AI work; I will call it the AI chip. When I ran the speaking on it, every request came back almost at once with a sound file you could play and hear nothing. There was no error and no warning. The phone said the job was done.

This post is about why that happened, how I made it speak, and how my first fix turned out, a day later, not to be doing what I thought.

## The short version

- On the AI chip, asking for speech gave back a silent sound file in about a tenth of a second, with no error.
- The same model spoke fine on the phone's main processor.
- The cause: the AI chip re-sorts a table of numbers to speed up its own arithmetic, and another part of the model then read the re-sorted table as if nothing had changed.
- My first fix made the phone speak, but a day later I found it had quietly handed most of that arithmetic back to the main processor.
- A better fix kept the work on the AI chip, and with a few more tweaks that was the fastest way to make speech in that day's test.

## What I saw

The model that does the speaking is LFM3-Omni-2B, an AI model small enough to download and run on a phone. It has a main part that works with words and a smaller speech part that turns them into sound. I ran it on a OnePlus 13, an Android phone, using llama.cpp, the free, open-source program that does the work of running the model. Llama Bro is built on it ([the setup](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/upstream-issue-hexagon.md#version-and-setup)).

I put all of the model on the AI chip and asked it to read three texts aloud, of 11, 55 and 151 words. All three came back in about a tenth of a second ([the measurements](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/results-2026-11-16.md)). Each file held only the short label every sound file of this kind starts with, saying what format it is in, and then nothing ([what happens](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/upstream-issue-hexagon.md#what-happens)).

Other ways of running it worked. To compare them I use one measure, "times real time": seconds of speech made for each second of work. Below 1, the phone makes speech more slowly than you would hear it; above 1, faster.

- **All on the phone's main processor:** it spoke, at 0.88 to 0.99 times real time.
- **The main part on the AI chip, the speech part on the main processor:** it spoke at 1.66 to 1.73 times real time, with the first sound after 0.11 to 0.19 seconds ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f154)). I will call this the split setup.

So the fault was in the speech part, and only on the AI chip.

## Every piece passed its test

A model works through many small steps of arithmetic. The usual way to find a broken one is to test each step on its own. I did, on the AI chip, with the exact sizes the speech part uses. All 18 tests passed.

So I tried the other way round: I moved different steps off the AI chip onto the main processor, a few at a time, and listened for whether the phone spoke. Most combinations still gave silence. Two things made it speak:

- Moving the multiplications, the heavy arithmetic at the heart of a model, to the main processor.
- Switching off one thing the AI chip does by itself, which comes next.

## One table, read two ways

A model is made of numbers, called weights, kept in large tables. The AI chip can multiply quickly only if a table is laid out in its own particular order. So the first time it uses a table, it re-sorts it into that order, in place. Think of a phone book re-sorted by street to suit one reader: anyone still looking names up alphabetically now finds the wrong person.

The model makes speech as a string of tiny coded bits of sound, one after another. Its speech part has a table with a row of numbers for each possible bit, and it uses that table twice for each one:

1. In a multiplication, to score every possible bit of sound so that the next one can be picked.
2. To look up the row for the bit just picked, like looking up one entry in the phone book, so the model knows what it has just said and can go on.

The multiplication wants the AI chip's order. The look-up wants the original one. Once the chip had re-sorted the table, the look-up read the wrong numbers. What it got was nonsense, and the first bit of sound the model then picked was the special marker that means "the sound has ended". So the speech ended before it began, and the file was empty.

```sketch
kind: flow
alt: The chip re-sorts the table for its multiplication, the look-up reads the re-sorted table as if it were in the old order, the model picks the end marker first, and the file comes out empty.
steps:
  - { label: The chip re-sorts the table, note: for its multiplication }
  - { label: The look-up expects the old order, note: and gets nonsense, tone: warm }
  - { label: The first sound picked is the end marker }
  - { label: An empty file }
```

That is also why both of the things that made it speak worked. In each case the table was never re-sorted.

No test caught it because each step was correct on its own. The multiplication was right and so was the look-up. The fault was only in the two of them sharing a table.

This is a mistake in the part of llama.cpp that drives the AI chip, not a limit of the chip itself. Any model that uses one table for both a look-up and a multiplication, kept in the part of memory the chip re-sorts, could hit it. I wrote up the facts for a report to the llama.cpp project, but have not posted it ([the notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/upstream-issue-hexagon.md)).

## The first fix, and what it was really doing

My first fix told the AI chip to leave any table that is also looked up in its original order.

The phone spoke. With everything on the AI chip it ran at 1.33 to 1.39 times real time, with the first sound after 0.13 to 0.19 seconds ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f155)). That is correct speech, but slower than the split setup. At first I took that to mean this small speech part simply runs better on the main processor. That did not hold up.

On 17 November I ran it again with a record of which chip each step went to. This model's tables are stored compressed, to save memory, and the AI chip can only multiply a compressed table after re-sorting it. Before each step, the software asks the AI chip whether it can do it. For this multiplication the chip said no 992 times out of 994, and each time the main processor did it instead.

So for every small slice of voice, the work went from the AI chip to the main processor and back again. That back-and-forth is likely part of why it was slower. The fix had made the phone speak, but not in the way I thought.

## The better fix

The right fix keeps the multiplication on the AI chip. I changed how the speech part's own steps are set up, in two ways ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d86)):

- The look-up now reads each row straight from the table, instead of through a version of the whole table reshaped into one long list, so the table can stay in the AI chip's order.
- One small step that the AI chip cannot do, and that had been sending work over to the main processor, is gone. Its result is now handed in ready-made.

Llama Bro carries this as a patch, a small change it makes to llama.cpp's code, and it is still one of those changes today ([the list of patches](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/native/patches/README.md)). The first fix was dropped.

With both changes, the speech part's work stayed on the AI chip the whole time. The model makes voice in slices of 80 milliseconds (thousandths of a second), and the speech part's share of each slice took 15.8 milliseconds on the AI chip, against 19.3 on the main processor in the split setup ([the timings](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/stages-2026-11-17.md#results-ms-per-frame)). So the speech part does not run better on the main processor after all.

That day I also tried three more speed tweaks on top, listed in the section for engineers below. With all of them, speech on the AI chip alone reached 2.36 to 2.38 times real time, against 1.68 for the split setup on the same test ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f156)). I listened to each version once. The AI chip's sounded very slightly better, but with one listen each I read that as no loss, not as a gain ([listening](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/stages-2026-11-17.md#listening)).

Two of those tweaks have since been dropped or changed, so 2.36 to 2.38 is that day's figure, not what Llama Bro does today. In a later check, with one of them dropped, the phone still spoke at 2.41 times real time ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d111)).

## What this does not show

Everything here is from one phone, a OnePlus 13, and one model. I did not test other chips or other models. Each speed figure is from one run per text, and the fastest figures are from one 55-word text and one voice. The mistake is in the part of llama.cpp that drives the AI chip as it was when I tested it, and it may have changed since.

## The details, for engineers

The story above is complete without this section. These are the exact figures and names.

- **The server and model.** The original llama.cpp `llama-server`, its `/tts` route with `response_format: wav`, voice `female`. The model is LFM3-Omni-2B Q4_K_M, with its Q8_0 mmproj. The NPU is the Hexagon backend. The empty file is a 44-byte WAV and an HTTP 200, and the log shows `n_tokens = 0`.
- **The settings that spoke.** `GGML_HEXAGON_RT_REPACK=0`. Or `MUL_MAT` filtered off the NPU with `GGML_HEXAGON_OPFILTER`. `GGML_HEXAGON_OPFUSION=0` and `GGML_HEXAGON_OPBATCH=1` did not help.
- **The table.** `a.gen.code.embd.weight`, the depthformer's codebook table. It is the weight of the logits `MUL_MAT`, and the source of a `GET_ROWS`, through a reshaped view, that embeds the sampled codes. After the repack, the first frame samples the end-of-audio code.
- **Why a per-graph check missed it.** `ARANGE` is not supported on the NPU, so the `GET_ROWS` and the `MUL_MAT` sit in different graph splits.
- **The language model.** It shares `token_embd` the same way. Upstream keeps it in a host buffer, `HTP0-HOST`, which is never tiled.
- **The keep-flat fix.** A host-only flag bit on the tensor. `can_tile` refuses marked weights, and an already tiled weight is unpacked. Skipping the repack alone crashed the DSP, with `dspqueue_read failed`.
- **The correction.** Hexagon has no flat kernel for quantised weights, so `supports-op` said no 992 times of 994 for the logits matmul. The depthformer's graph split NPU, CPU, NPU on every pass.
- **The repack.** `ggml_hexagon_graph_repack` tiles each matmul's weight in place the first time it runs. Found and tested at b12352 (`5676dfb`), on `htp-v79`.
- **The replacement.** Patch 0005 (now `0005-lfm3a-depthformer-no-cpu-ops.patch`) makes the depthformer read each codebook's row with a 3-D `get_rows` on the weight itself (`inp_codes_cb`), with no flattened view, so the table can stay tiled, and passes the positions in as an input (`inp_pos_cb`) instead of `ARANGE`. From the per-stage timer on the 55-word text, seed 42: graph fix alone 1.34×, depthformer 30.3 ms per frame; plus positions input 1.53-1.55×, depthformer 15.8 ms (19.3 on the CPU in the split); plus `GGML_HEXAGON_OPPOLL=1` 2.04×; plus no text head 2.31×; plus `-fa on` 2.36-2.38×. The split was 1.68×, or 1.83× with the head skipped.
- **The three extra tweaks of 17 November.** (1) The CPU, which hands work to the NPU and waits for results, was told to keep polling instead of sleeping until they arrived; when it slept, the CPU's own share ran three to four times slower. (2) The language model had been computing a text token for every audio frame, which the speech never uses; it was made to skip that (the text head). (3) Flash attention, a faster way of doing the step in which the model looks back over what came before, which llama.cpp can switch on. On 2026-11-19 the text-head skip was dropped because it was the change that took the most work to redo on each llama.cpp upgrade. Whether Llama Bro polls has changed since, because newer llama.cpp changed how it waits for the NPU ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d259)).
- **The first day's notes** suggested teaching the NPU's lookup to read the tiled table; the keep-flat fix was kept in the research folder.
- **Since then.** The text-head patch (0006) was dropped on 2026-11-19; the phone gave 2.41× without it. `LlamaBroConfig.npuPolling` was made on by default on 2026-11-17 and turned off again the same day ([the amendment](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d90)). Since b12979, `npuPolling = false` sets nothing, and upstream's default polls for up to 50 ms and then blocks.
- **The shortest text sent whole** (returned in one piece rather than streamed as it is made): 1.37× in the split, and 1.16× with the keep-flat fix ([the measurements](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/speech-output/results-2026-11-16.md#why-the-npu-gives-empty-audio-and-a-fix-2026-11-16-w9)).
- **Not built:** teaching the NPU's `GET_ROWS` to read the tiled table.
