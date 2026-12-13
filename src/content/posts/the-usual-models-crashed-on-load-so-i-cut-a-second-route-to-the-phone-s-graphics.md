---
title: The usual AI models crashed as they started, so I cut a second way to use the phone's graphics chip
description: Llama Bro runs AI models on your phone, and I tried a second way of making it use the phone's graphics chip. On my phone the two popular models I tried closed the program as they started up, and the one that did start answered in nonsense. Why I cut it, what a later retry found, and what I kept.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [GPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f64
  - docs/decisions.md#d31
  - docs/research/findings.md#f174
  - docs/decisions.md#d112
  - docs/research/findings.md#f63
  - research/p2/opencl-speed/results.md#vulkan-p2-t5-f64-2026-11-05
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, like LM Studio does on a computer, with nothing sent over the internet. It is my app, and also a kit other apps can use. You pick a model, it downloads, and you talk to it. Three chips in the phone can do the work of running the model: its main processor, its graphics chip (the chip that draws the screen) and its AI chip.

There are two common ways for an app to hand work to a graphics chip. One is called OpenCL. The other is called Vulkan. I built Llama Bro's support for Vulkan, tested it on my phone, and then cut it from the first release. On the phone I tested, the two popular models I tried made the whole program close every time I started them up with Vulkan, and the one model that did start gave nonsense. This post is about what happened, and why I cut it.

## The short version

- The phone is a OnePlus 13. Its graphics chip is made by Qualcomm and called the Adreno 830.
- With Vulkan, six tries at starting two ordinary models all ended the same way: the program running the model closed on the spot, with no chance to recover.
- A smaller model did start, but when I said "Hello" it answered "edlyedlyedly" and kept going.
- Both faults are bugs in the chip's own driver, the software the chip maker supplies so that programs can use the chip. Other people had reported them. When I looked, neither was fixed.
- I took Vulkan out of the first release and kept the graphics chip working through the other way, OpenCL. Later I got Vulkan working with some fixes to llama.cpp's code, and it was slower than the main processor.

## What I built

The speed of Llama Bro comes from llama.cpp, a free, open-source program that does the work of running the model. It already has a part that talks to Vulkan. My job was to get that part into an app and check that it works on a real phone. That is the same job I did for the phone's AI chip and for OpenCL.

The Vulkan part went into the app without trouble. Once it was in, the phone listed the graphics chip as something the app could use. Being listed is not the same as running a model on it, so the next step was to start models and ask them things.

## What happened on the phone

Before a model can answer, it has to be loaded: copied from the phone's storage into memory and set up on the chip that will run it. That is the wait you see after picking a model and before you can type. Loading is where things went wrong.

I tested with a ready-made program that comes with llama.cpp for running a model, made from the same code as Llama Bro's, rather than through my app. I told it to put the whole model on the graphics chip.

I tried two models that many people run: Qwen3.5 4B and Llama 3.2 3B. Both are AI models you can download and run on a phone. A model is made of numbers, and "4B" means four billion of them. I used the usual compressed form of each. Compressing a model stores each of its numbers in less space, so the file is smaller and fits in a phone. Six loads in all, and every one ended the same way. The program stopped dead.

```sketch
kind: flow
alt: "Loading a model with Vulkan on this phone: the driver refuses one of the small programs the model needs, reports only an unknown error, and the program running the model closes."
steps:
  - { label: The program loads a model }
  - { label: The driver refuses one program, note: It reports only "unknown error", tone: warm }
  - { label: The program closes, note: Nothing in it can stop this }
```

Here is what is going on in that picture. To run a model on a graphics chip, the app hands the driver a set of small programs, and the driver prepares each one for the chip. On this phone, the driver failed to prepare one of them: the one that does the multiplying for this compressed form. All it said was "unknown error". llama.cpp had no way to recover from that, so the whole program closed.

That last part is what made this serious. When Llama Bro loads a model, it tells the app which chip the model ended up on and why, and when a chip cannot be used it says so, so the app can carry on with another chip. This crash happens too early for any of that: the program closes before Llama Bro can say anything. An app using Llama Bro that asked for the graphics chip through Vulkan would have closed in the middle of loading, on a phone like mine.

llama.cpp has six settings that turn off particular shortcuts its Vulkan code takes to go faster. I tried them one at a time and all together. None of them avoided the crash.

## The model that did load

A smaller model, Qwen3 0.6B (0.6 billion numbers), in a different, less compressed form, loaded without crashing. I said "Hello" and asked for 32 words back.

The main processor answered with a sentence: "Question! I'm a bit confused about the problem. Let me try". Vulkan answered "edlyedlyedly" and went on in the same way. It was also slower. Models write in small pieces, roughly a word or part of one. Vulkan wrote 34.8 pieces a second and the main processor wrote 70.1, so the one model that loaded was both slower and wrong.

## Whose bug it was

I first suspected my own work. I had made the Vulkan part with the tools in Google's kit for building Android apps, and the tool that turns those small programs into the form a driver reads might have produced faulty ones. That suspicion was wrong. People on llama.cpp's public list of reported problems had already checked: two different versions of that tool produced exactly the same program, byte for byte, and it passed the standard check for valid programs. The same crash had been reported on two other phones with the same graphics chip, and one of those reporters had traced it to the driver.

What the record said, as of when I looked:

- The crash happens only for this one compressed form. Other forms do not hit it.
- Open-source drivers for the same chip, not made by Qualcomm, prepare the same program without trouble.
- The report was still open and had been marked as gone quiet, with no reply from the people who run llama.cpp and no fix.

The nonsense from the smaller model matched a different known bug in the same driver. A Qualcomm engineer had written a fix for llama.cpp, but it was a draft and not yet accepted, and it did not mention my chip or the crash.

So there were two bugs, neither mine, and neither fixed in the original llama.cpp project.

## Why I dropped it

The decision, in my own words from the record: Vulkan comes out of the first release, and the graphics chip is served by OpenCL. The reasons:

- The crash cannot be recovered from, so with Vulkan an app using Llama Bro could close in the middle of loading a model.
- It would need two fixes from other people, and neither was in sight.
- I already had a way to the same chip that worked. A model works in two stages: first it reads what you sent it, then it writes its answer. On the same phone, OpenCL read what it was sent about three times faster than the main processor ([how OpenCL did](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f63)).

I kept the build steps for the Vulkan part, so that I could try again once others' fixes arrived. An app using Llama Bro asks for a chip by what it is, such as "the graphics chip", and not by which of the two ways is used to reach it. So if Vulkan came back, apps using Llama Bro would not need to change.

## Trying again, and what I found

I did retry two weeks later, with a newer llama.cpp, on a driver newer than the one in the other people's reports. This time I used a test program that comes with llama.cpp, which runs each of those small programs on the chip and checks its results. Vulkan was still broken, and in more places. Besides the original crash, the multiplying programs for five other kinds of model file also failed to prepare, and the few checks that ran before each crash gave wrong results.

Qualcomm's engineer had by then written three fixes for this driver, and I applied them to my copy of llama.cpp's code. They cured every case except the original one, the crash for the usual compressed form. For that, I tracked the fault down to one step in that small program, and wrote a change of my own that does the step in a slightly different way. With it, every check passed and the models' answers made sense. On Llama 3.2 3B, Vulkan's answers matched OpenCL's word for word in all three rounds.

There was one more problem. When a big batch of work went to the chip at once, the driver gave up on the graphics chip partway through and reported it as no longer there, which stopped the run. I fixed it by sending the work in smaller pieces.

So Vulkan can be made to work on this phone. It is not worth it. I timed Llama 3.2 3B given a long instruction. Reading that instruction took about four times as long with Vulkan as on the main processor, and about fourteen times as long as with OpenCL. Writing the answer was about 10% slower than on the main processor. The one gain is loading, the wait before the model is ready: 4 seconds with Vulkan, against about 6 on the main processor and 13 to 15 with OpenCL (68 seconds the very first time).

My decision to leave it out held, now for speed and not for crashes. I then took the Vulkan build steps out of the app's code and moved them, with the fixes, into a research folder ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d112)).

## What this does not tell you

- It is one phone, a OnePlus 13, and one graphics chip. A newer chip, or a newer driver, could behave differently. Qualcomm's newer graphics chips have extra parts built for the kind of multiplying a model does, which may change the speed.
- It says nothing about Vulkan on other makers' chips. The faults here are in this chip's driver.
- Even after the fixes, if the driver fails to prepare any one of those small programs, the whole program still closes. A driver with a different bug would take an app down in the same way.

## The details, for engineers

The story above is complete without this section. These are the exact versions and numbers.

- **The forms and the route.** The usual compressed form is Q4_K_M; the smaller model was Qwen3 0.6B at Q8_0. The first tests ran in llama.cpp's `llama-server`. The six loads were Qwen3.5 4B and Llama 3.2 3B at Q4_K_M, fully offloaded. The Qwen3 0.6B generation figures are tokens a second.
- **First test.** llama.cpp build b12052. The Vulkan library was about 31.4 MB, mostly precompiled shaders, and 6.1 MB inside the AAR. It built with NDK 29.0.14206865 and Vulkan-Headers and SPIRV-Headers 1.3.275.
- **The crash.** In the server log: `ggml_vulkan: compute pipeline creation failed for mul_mat_vec_q4_k_f32_f32: vk::Device::createComputePipeline: ErrorUnknown`, then `terminating due to uncaught exception of type vk::UnknownError`. ggml-vulkan re-throws the error at `ggml-vulkan.cpp:771-775`.
- **Switches tried.** `GGML_VK_DISABLE_INTEGER_DOT_PRODUCT`, `_F16`, `_COOPMAT`, `_MMVQ`, `_DOT2` and `_BFLOAT16`, alone and together. None helped.
- **The same bug elsewhere.** [llama.cpp issue 28635](https://github.com/ggml-org/llama.cpp/issues/28635), on a RedMagic 10 Pro and a Honor, driver 0.800.74. The failing variant is `mul_mat_vec_q4_k_f32_f32` in its `_subgroup_no_shmem` form. q5_k, q6_k, q8_0, iq* and f16 pass. It fails when the `BLOCK_SIZE` specialization constant is 32 or more. Mesa/Turnip and lavapipe compile it. NDK 26 and NDK r29 produce byte-identical SPIR-V for it, and it passes `spirv-val`. An older report of the same failure is [issue 12421](https://github.com/ggml-org/llama.cpp/issues/12421).
- **The Q8_0 bug.** It matches [pull request 30821](https://github.com/ggml-org/llama.cpp/pull/30821): the driver miscompiles 8-bit vector `pack32` and `unpack8`. The pull request adds a Qualcomm-only specialization constant, or `GGML_VK_AVOID_8BIT_VECTORS=1`.
- **Memory figure.** Vulkan0 reports 19 203 MiB total and free on a phone with 15.1 GB of RAM. For an integrated GPU ggml sums every heap the driver lists, and on a phone those heaps are views of the same RAM, so the figure is an overcount and free always equals total.
- **The retry.** llama.cpp b12479 with patches 0001 to 0008, driver `V@0800.77`. Now q4_K, f16, q4_0, q8_0, q5_K and q6_K all aborted on their own mat-vec pipelines. Qualcomm's [30824](https://github.com/ggml-org/llama.cpp/pull/30824) (merged after my pin), [30826](https://github.com/ggml-org/llama.cpp/pull/30826) and [30821](https://github.com/ggml-org/llama.cpp/pull/30821) became my patches `vk1` to `vk3`. With them, MUL_MAT passed every case for all but q4_K.
- **The q4_K bisection.** A body that reads only one `data_b_v4` element fails. Reading B as two `data_b_v2` loads, or as scalars, compiles, and q4_K then passes MUL_MAT 116 of 116 and MUL_MAT_ID 110 of 110. Patch `vk4` does that for every vendor.
- **Device loss.** Upstream submits every 200 GFLOP, about 1.7 s on this phone, and the driver then returns `ErrorDeviceLost`. `vk4` limits Qualcomm's proprietary driver to 20 GFLOP and 16 nodes a submission, and reports FLASH_ATTN_EXT as unsupported there, so llama.cpp's automatic setting runs attention as MUL_MAT and SOFT_MAX.
- **Speed after the patches.** Llama 3.2 3B Q4_K_M, three rounds, a 668-token prompt:

  | Arm | Ready | Prompt, tokens a second | Answer, tokens a second |
  |---|---|---|---|
  | CPU | 5.9 to 6.2 s | 82 to 84 | 18.1 to 18.5 |
  | OpenCL | 12.9 to 14.8 s (68 s on the first load) | 269 to 271 | 19.7 to 20.0 |
  | Vulkan | 3.9 to 4.5 s | 19.5 to 19.6 | 16.6 to 16.8 |

  One round each of the others, Vulkan against the CPU: Qwen3.5 4B prompt 14.5 against 62 and answer 10.9 against 13.3; Phi-4-mini Q8_0 prompt 12.5 against 82.5 and answer 7.5 against 10.9.
- **Where it is now.** The patches and the build recipe are in `research/vulkan-adreno/`, not in the live build. A retry is worth a look once 30821 and 30826 merge and the q4_K load is fixed upstream. [The full record of the first failure](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f64), [the retry](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f174) and [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d31).

The rest of the work is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
