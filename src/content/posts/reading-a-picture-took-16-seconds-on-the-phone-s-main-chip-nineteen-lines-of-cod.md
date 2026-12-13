---
title: Reading a picture took 16 seconds on a phone's main processor. A 19-line fix made it 3
description: A small AI model took 16 to 18 seconds to look at one picture when the phone's main processor did the work. I blamed an update and was wrong. What the real cause was, and the short fix from another person that brought it down to about 3 seconds.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [llama.cpp, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f123
  - docs/research/findings.md#f126
  - docs/research/findings.md#f127
  - docs/decisions.md#d53
  - docs/decisions.md#d55
  - research/b12352/README.md#method
  - research/b12352/README.md#result
  - sdk/native/patches/README.md
  - sdk/native/patches/0002-bf16-neon-vec-dot.patch
  - research/b12352/encoder-time.sh
  - research/b12352/bf16-neon-ab.sh
  - research/b12352/red-blue.json
derived:
  - { value: "3.5", from: "18.1 / 5.2" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app and the kit other apps can use to run AI models on an Android phone itself, with nothing sent over the internet. In the app you can attach a picture to a chat and ask the AI about it.

When the phone's main processor did the work, one small picture took 16 to 18 seconds to look at before the AI could start answering. That is a long wait for one picture. At first I put it down to a recent update to the free program Llama Bro is built on, which I thought had made it slower. I was wrong, and the way I was wrong is most of this post.

## The short version

- Before the AI can answer a question about a picture, a separate step turns the picture into numbers. On the phone's main processor, that step took 16 to 18 seconds for one small picture.
- My first explanation was that an update had made it slower. It had not. I had compared two copies of the program that were put together with different settings.
- One of those settings made the step faster, but it also changed some of the AI's written answers, and made writing no faster, so I did not turn it on.
- The real cause was a gap in the program: on phone chips, one kind of sum had no fast version. Someone else had already written a 19-line fix. With it, the same step took about 3 seconds, and the answers did not change.

## What I was timing

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running an AI model. An AI model is a large file of numbers that a program like this works through to write an answer. A model that reads text cannot look at a picture directly. A second file, which I will call the picture reader, turns the picture into numbers the model can work with. The picture reader stores its numbers in a format called BF16: each number is written in 16 bits, a little less exactly than usual, to save space.

A phone has three chips that can run a model: its main processor, its graphics chip and its AI chip, which is the one built for the job. If the model runs on the AI chip, the picture step normally runs there too ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d53)), and it takes 0.35 seconds ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f123)). So the slow case only matters in two situations: a phone with no AI chip, and an app that asks for the picture step to run on the main processor.

The test used Qwen3.5 0.8B, one of the AI models you can download and run on a phone. The "0.8B" means it is made of 0.8 billion numbers, which makes it a small one. The phone was a OnePlus 13. The model ran on the AI chip, and the picture step ran on the main processor. The picture was 640 by 480 pixels, red on the left and blue on the right. A phone slows itself down when it gets hot, so I waited until it had cooled before each run.

## The first conclusion, and why it was wrong

A program's code has to be turned into something the phone can run before it can be used. That is called building it, and it is done by another program, called a compiler. The settings given to the compiler can change how the finished program behaves, and how fast it is.

I had an earlier experiment in which the picture step took 5.4 seconds. Then I moved to a newer version of llama.cpp, and the step took 18.1 seconds. Same phone, same model, same picture. It looked as if the new version had slowed it down by more than three times. The obvious next step was to find which change in the new version did it.

Before I went looking, I built the old and the new version with exactly the same settings and timed them one after the other.

- The old version: 18.3 seconds.
- The new version: 18.1 seconds.

Two runs each. The versions were not the difference. The settings were. For the earlier experiment I had used the list of settings that llama.cpp publishes for phones with Snapdragon chips, a make of chip used in many Android phones. For the newer version I had used the plainer list that Llama Bro's kit uses. So there was no slowdown to hunt for, and nothing to report to the llama.cpp team ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f123)).

I went through the Snapdragon list, and one setting looked responsible. I will call it the fast-maths setting. It lets the compiler add up decimal numbers in a different order from the one written in the code. That sounds harmless, but a computer rounds off every decimal number it stores, so adding the same numbers in a different order can give a result that differs in its last digits. I built the new version again with only that setting changed. The picture step took 5.2 seconds, twice, and the AI's answer about the picture was the same. About 3.5 times faster.

## Why I did not turn the setting on

The setting does not stay in one place. It changes how the compiler handles every decimal sum the main processor does, including the ones that write the AI's text answers. So I measured those too.

For this I used Qwen3.5 4B, a larger model, made of 4 billion numbers, running on the main processor. The two builds took turns, one then the other, for three rounds. Each time the model read an instruction 2,071 pieces of words long and wrote 128 pieces of answer. (A model reads and writes in pieces of words, each roughly a word or part of one.)

- Reading the instruction: 63.2 pieces a second with the plain build, 61.2 with the fast-maths setting. No faster.
- Writing the answer: 14.7 pieces a second with the plain build, 14.3 with the setting. No faster.
- I asked five questions, with the model set to always pick its single most likely next word, so it gives the same answer every time and any difference comes from the build, not from chance. Three of the five answers differed between the builds. The differences were small. In one, the wording changed from the 15th word. In another, the answer showed a piece of code, set apart in a box the way a chatbot shows code, instead of a sentence. In another, a colon moved in or out of bold type. All five answers were still correct.

So the setting helped one step in one situation and did nothing for text. And it would make this phone's main processor give slightly different answers from the standard build, everywhere ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f126)). A speed gain in one place is not worth different answers in every other place, so I did not take it. The record does not say why this setting speeds up that one step.

There was also a simple way around it. The same picture reader stored in F16, another 16-bit format that splits its bits a little differently, took between 1.8 and 2.5 seconds. But that needs a picture reader in that format to exist and to be the one the app downloads, which the record lists as a choice still to be made.

## What was actually slow

I wanted to know why the picture step was slow at all, not only that one setting hid it. The answer was in llama.cpp's code for multiplying numbers.

Every step the picture reader takes is made of huge numbers of small sums: take a row of numbers, multiply each one by the matching number in another row, and add up the results. llama.cpp has a fast way to do that sum for BF16 numbers on several kinds of chip, among them the ones in PCs. Phone chips, which are a kind called ARM, had none. On a phone, those BF16 sums were done one number at a time, with extra care over rounding. That is correct, and it is slow ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f127)).

The llama.cpp project already knew about this. Someone had reported the problem, and someone had written a fix and sent it in for review: pull request number 30432. A pull request is a proposed change, waiting for the people who run the project to check it and accept it. It was not mine. It is 19 lines. Instead of one number at a time, it works through 8 at once. Any numbers left over at the end still go the old, slow way.

I read every line of the change before I used it. Then I added it to Llama Bro as a patch, which is what I call a small change Llama Bro makes to llama.cpp's code. I timed the picture step with and without it, three runs each, taking turns, with the phone cooled before each run.

- Without the patch: 16.5 seconds (16.55, 16.54 and 16.59).
- With the patch: 3.1 seconds (3.16, 3.10 and 3.08).
- The F16 picture reader, which the patch has no reason to change: 2.16 seconds both ways.
- The text answers on the main processor: exactly the same, down to every character. That was expected, because the text model stores its numbers in a different format, which never uses these BF16 sums.
- The answer about the picture: still right.

```sketch
kind: bars
alt: With the picture step on the phone's main processor, in a first set of runs the plain build took 18.1 seconds and the same build with the fast-maths setting 5.2 seconds. In a second set, the plain build took 16.5 seconds and the build with the 19-line patch 3.1 seconds.
caption: "Qwen3.5 0.8B, one 640 by 480 picture, picture step on the main processor, a OnePlus 13. Two sets of runs: the plain build took 18.1 s in the first and 16.5 s in the second."
unit: s
bars:
  - { label: "First set: plain build", value: 18.1 }
  - { label: "First set: fast-maths setting", value: 5.2, tone: soft }
  - { label: "Second set: plain build", value: 16.5 }
  - { label: "Second set: 19-line patch", value: 3.1, tone: warm }
```

The plain build took 18.1 seconds in the first set of runs and 16.5 in the second. From the second set on, a separate cooler was fixed to the outside of the phone. I did not test whether that explains the gap, so I only note that the two sets were not run under the same conditions. Each comparison that matters, patch against no patch and setting against no setting, was run within one set, under the same conditions on both sides.

## What I decided

I ship the 19 lines as a patch, and will drop it once the change is in the llama.cpp version I build on. It makes the picture step faster without changing a single answer, unlike the setting ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d55)). The speed is the work of the person who wrote the change for llama.cpp. All I did was find it, check that it did what it said, and use it. In the llama.cpp version I moved to on 4 December, the change had still not been accepted ([the patch list](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/native/patches/README.md)).

What I tested: one phone, one small model, one picture, with the phone cooled. I did not test other phones, other models' picture readers, or pictures of other sizes. The patch helps only where the picture step runs on the main processor with a BF16 picture reader, which on a phone with an AI chip is not what most apps do by default.

The lesson I would keep is the one about my first conclusion. The two numbers were true. The story I put between them was a guess. What worked was building both versions the same way before searching for a cause.

## The details, for engineers

The story above is complete without this section. This is the setup, for reproducing it.

- **Setup.** llama-server built by `build-at.sh` (upstream CMake, `GGML_CPU_ALL_VARIANTS`, as the SDK builds), model `Qwen3.5-0.8B-Q4_K_M` on `HTP0` with `-ngl 99`, projector on the CPU with `--no-mmproj-offload`, a 640x480 picture, timing taken from `prompt_ms`. The script waits for thermal status 1 or lower before each run ([the method](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/b12352/README.md#method)).
- **The two builds I first compared.** b12052 with upstream's `arm64-android-snapdragon` preset, which is one CPU library built with `-march=armv8.7a+fp16+dotprod+i8mm -ffp-model=fast -fvectorize -flto`: 5.4 s. b12352 with the SDK's build: 18.1 s.
- **The same build at both commits.** b12052 18.3 s, b12352 18.1 s. Then b12352 with only `-ffp-model=fast -fno-finite-math-only` on its CPU variants: 5.2 s, twice, thermal 0, answers unchanged. The Hexagon backend's CMake rejects those flags, so that build left the Hexagon backend out and its CPU libraries were copied over the default build's.
- **Text A/B.** `cpu-flags-ab.sh`: Qwen3.5 4B Q4_K_M, prefill of 2,071 tokens and decode of 128 tokens, greedy sampling for the five reply comparisons. Q4_K matmuls use integer dot products, which the flag does not touch.
- **The cause.** `ggml_vec_dot_bf16` in `ggml/src/ggml-cpu/vec.cpp` has SIMD paths for x86, RISC-V, POWER and s390 and none for ARM, so it runs a scalar loop summed in double. llamafile's `sgemm` has no ARM BF16 case either, and none of the Android CPU variants enables BF16 (`ggml/src/CMakeLists.txt`).
- **The patch.** `0002-bf16-neon-vec-dot.patch`, from upstream PR [#30432](https://github.com/ggml-org/llama.cpp/pull/30432) (head `cde3115c`, issue [#29917](https://github.com/ggml-org/llama.cpp/issues/29917)), applied at b12352. It loads 8 BF16 values per step, widens them exactly to F32, and keeps two FMA accumulators; the remainder goes through the scalar loop. Its `vec.cpp` hunk, as carried:

```cpp
#elif defined(__ARM_NEON) && defined(__aarch64__)
    float32x4_t sum0 = vdupq_n_f32(0.0f);
    float32x4_t sum1 = vdupq_n_f32(0.0f);
    for (; i + 8 <= n; i += 8) {
        const uint16x8_t vx = vld1q_u16((const uint16_t *) (x + i));
        const uint16x8_t vy = vld1q_u16((const uint16_t *) (y + i));
        const float32x4_t x0 = vreinterpretq_f32_u32(vshll_n_u16(vget_low_u16(vx), 16));
        const float32x4_t x1 = vreinterpretq_f32_u32(vshll_n_u16(vget_high_u16(vx), 16));
        const float32x4_t y0 = vreinterpretq_f32_u32(vshll_n_u16(vget_low_u16(vy), 16));
        const float32x4_t y1 = vreinterpretq_f32_u32(vshll_n_u16(vget_high_u16(vy), 16));
        sum0 = vfmaq_f32(sum0, x0, y0);
        sum1 = vfmaq_f32(sum1, x1, y1);
    }
    sumf += (ggml_float) vaddvq_f32(vaddq_f32(sum0, sum1));
```

- **The A/B.** `bf16-neon-ab.sh`, three alternating rounds. Round 1 also ran the F16 projector and the greedy CPU text replies. The patch also adds `test-backend-ops` cases for short BF16 matmuls, which exercise the tail loop.
- **When to drop it.** When PR #30432, or another ARM BF16 path, is in the pinned build. At b12979 (4 December) it was not.
- **Not done.** I did not report anything upstream, because there was no regression, and the PR for the real gap already existed. I did not measure other phones, other projectors, or the cooler's effect.

The SDK and the demo app are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
