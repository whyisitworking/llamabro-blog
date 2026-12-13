---
title: I fixed a second way to run AI on my phone's graphics chip, and it was the slowest
description: A second way of using a phone's graphics chip to run an AI model crashed the app or gave wrong answers. I got it to give right ones, and it was still slower than both the phone's main processor and the usual way of using the graphics chip. What I measured, and why I left it out.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [GPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f174
  - docs/decisions.md#d31
  - research/vulkan-adreno/README.md
derived:
  - { value: "8", from: "668 / 82" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet: an app, and a kit other apps can use. A phone has three chips that can do the work of running a model: its main processor, its graphics chip, and a chip built for AI. This post is about the graphics chip in my test phone, a OnePlus 13.

An app cannot talk to a graphics chip directly. It goes through the chip's driver, a piece of software from the chip's maker (here Qualcomm) that takes the app's instructions and carries them out on the chip. There are a few standard ways of handing a driver work, and I will call each one a route. This phone has two routes that can run an AI model. Llama Bro uses one, called OpenCL. The other, called Vulkan, did not work: the app closed in the middle of getting a model ready, and when it did get as far as answering, the answers were nonsense. So I left it out of the plan.

Then I went back and made it work. This post is what that took, and what I found when it did.

## The short version

- The second way of using the graphics chip crashed the app, or gave wrong answers, with every way of storing a model's numbers that I tried.
- Three fixes from an engineer at Qualcomm, plus a small change of my own, made it work. Its answers now make sense, and for one model they match the usual graphics route word for word.
- Working was not the same as worth using. It was by far the slowest at taking in a question, and a little slower than the main processor at writing the answer.
- Its one win is that it gets ready quickest: about 4 seconds, against about 6 on the processor and 13 to 15 on the usual graphics route.
- So I left it out. And one thing did not change: a fault in the graphics chip's driver can still close the whole app.

## What was wrong

An AI model is made of billions of numbers. Running it means doing a very long run of small calculations with those numbers. Before the graphics chip can do a kind of calculation, the driver has to turn that calculation's instructions into a form the chip understands. I will call that setting it up. On the OnePlus 13, with the driver it has now, setting up failed for the calculation that does most of the work. When that happens, there is nothing the app can do about it. The whole app closes.

To save space, a model file stores its numbers squeezed into fewer digits, and there are several ways of doing the squeezing. The main calculation has a separate version written for each way. I tested six of these versions one at a time, with a test program that runs each on the graphics chip and checks its result against the processor's. Every one failed, in one of two ways:

- **One version failed before it could run at all.** It is the one needed by two of the three models in this post. The driver would not set it up.
- **The other five ran a few checks and then crashed.** And the few results they did give were far from right.

I had seen this before, on an older copy of llama.cpp, the free, open-source program that Llama Bro uses to run models. It was why I left the route out. The newer copy was worse, not better.

## Three fixes from Qualcomm

A Qualcomm engineer had written three fixes for this chip and offered them to llama.cpp. Each one changes a small part of the instructions llama.cpp gives this kind of graphics chip. One has since been accepted into llama.cpp. One is approved and waiting to go in. One is waiting for someone to look at it. All three fitted my copy without trouble.

With these in, five of the six versions passed every check. The sixth, the one that failed before it could run, still would not set up.

## The one that would not start

Finding out why took a lot of cutting. I took the instructions for that one calculation, removed a piece at a time, and tried to set it up after each cut. Removing any one of the pieces I tried made no difference: it still failed. A version with nothing in it worked. A version that read only the first of its two inputs worked. A version that read just the second input, and did nothing with it, failed.

So the driver was choking on how the instructions read that second input: four numbers in one go. Reading the same numbers two at a time, or one at a time, worked. The version for a neighbouring way of squeezing numbers already reads two at a time, so I changed this one to match. That change is the first part of my patch, which is what I call a small change Llama Bro makes to llama.cpp's code. After it, the sixth version passed all its checks too.

I am calling this a fault in the driver and not a mistake in the instructions, because others had found the same instructions work elsewhere: on a newer Qualcomm graphics chip with a newer driver, and with a free, open-source driver written for these chips. The fault is in this version of the driver, on this chip.

## Then the chip gave up

With every check passing, I ran a real model and gave it a question. Partway through, the driver gave up on the chip and cut it off. It reports this as "device lost", and the model stops with it.

The cause was how much work I handed over at once. llama.cpp sends the chip its work in batches, and it normally puts up to 200 billion calculations in one batch. This chip does about 115 to 145 billion calculations a second here, so a full batch takes it about 1.7 seconds. The driver gives up on anything that takes that long.

So the second part of my patch makes the batches smaller, and it limits them in two ways. One is the number of calculations: at most 20 billion. The other is the number of stages of the model's work: at most 16. The second limit is needed because one model, Qwen3.5 4B, has stages whose work llama.cpp does not count, so a batch could look small and still take too long. For that model, 100 stages in a batch made the driver give up, and 64 did not.

The third part of the patch turns off a shortcut, a faster way of doing one particular stage, because that stage on its own took longer than the driver allows.

## Is it right now?

Correct is easy to say and hard to show, so I compared the actual words. I used three AI models that can be downloaded and run on a phone: Llama 3.2 3B, Qwen3.5 4B and Phi-4-mini. Models read and write text in small pieces, roughly a word or part of one. I gave each model one instruction 668 pieces long and asked for a reply of up to 128 pieces. I set each model to always pick the word it rated most likely, so the same instruction gives the same answer every time.

- **Llama 3.2 3B:** on the second graphics route, the reply was identical to the usual graphics route's, all three times I ran it. Both matched the processor's reply for the first 26 words, then went on with different words that made just as much sense.
- **Qwen3.5 4B:** sensible, and the same as the processor's reply for the first 38 words. The usual graphics route writes a stream of eights for this model, which I wrote about [in another post](/blog/the-phone-s-graphics-chip-answered-every-question-with-8888888/).
- **Phi-4-mini:** sensible, and the same as the processor's reply for the first 37 words. The garbled stream I had seen from this route earlier is gone.

So the second route now gives right answers. That was the goal, and it was met.

## How fast, by each route

There are three waits a person notices. First, the model has to be got ready before it can take a question. Then it reads the whole instruction, and nothing appears on screen until it has. Then it writes the reply, piece by piece.

I measured Llama 3.2 3B three times on each route, on the OnePlus 13. Android phones report how hot they are on a scale of levels, and during these runs the phone was at the two mildest levels above normal, light and moderate. The table gives the range over the three runs.

| Route | Getting ready | Reading the instruction | Writing the reply |
|---|---|---|---|
| Main processor | 5.9 to 6.2 s | 82 to 84 pieces a second | 18.1 to 18.5 pieces a second |
| Usual graphics route (OpenCL) | 12.9 to 14.8 s | 269 to 271 pieces a second | 19.7 to 20.0 pieces a second |
| Second graphics route (Vulkan) | 3.9 to 4.5 s | 19.5 to 19.6 pieces a second | 16.6 to 16.8 pieces a second |

The usual graphics route took 68 seconds to get the model ready the very first time. The figure in the table is for the times after that.

```sketch
kind: bars
alt: Reading the instruction, in the slowest of three rounds each, the second graphics route managed 19.5 pieces a second, the processor 82 and the usual graphics route 269.
caption: Llama 3.2 3B on a OnePlus 13, reading a 668-piece instruction. The slowest of the three rounds for each.
unit: pieces/s
bars:
  - { label: Second graphics route, value: 19.5, tone: warm }
  - { label: Processor, value: 82, tone: soft }
  - { label: Usual graphics route, value: 269, tone: soft }
```

Reading the instruction is where it falls furthest behind: about 4 times slower than the processor, and about 14 times slower than the usual graphics route. For this 668-piece instruction, that is a wait of more than half a minute before the first word of the reply, against about 8 seconds on the processor. Writing the reply is closer, but it is about 10% slower than the processor, and the usual graphics route is ahead of both.

I ran each of the other two models once on this route and once on the processor. Qwen3.5 4B read at 14.5 pieces a second against the processor's 62, and wrote at 10.9 against 13.3. Phi-4-mini read at 12.5 against 82.5, and wrote at 7.5 against 10.9. Those are single runs, so they show which way things go, not a measured range.

## Why I did not ship it

A route that gives right answers but is slow at the part people notice first is a route nobody should be sent to. It is slower to read and slower to write than the processor, and far slower than the usual graphics route. Its one gain, getting ready quickest, is used up by the first long instruction.

The decision I made in November still holds, but for a different reason. It was made because the route crashed. It now holds because the route is slow. Llama Bro can choose which chip to use for you. Bringing this route back would add a third choice that it should never pick on this phone's chip.

There is a second reason. Even with every fix in, if the driver fails to set up any calculation on this route, the whole app still closes, with no way to catch it first. A driver with another fault would still close the app in the middle of someone's chat.

## What this does not show

One phone, one chip, one driver version. The driver on this phone is newer than the one in the original report of this fault, and the same instructions work on a newer Qualcomm graphics chip with a newer driver. So a newer phone, or a newer driver, could change the speed. A newer chip also has extra hardware for the bulk multiplying a model does, which this one lacks.

The runs in the table were also done before I added the limit of 16 stages per batch. That limit costs about 1% of the writing speed. I ran the tests again with it, and the replies did not change, but by then the phone had got so hot that it slowed itself down, and the processor wrote at only 3.4 to 7.7 pieces a second. So I did not use those runs.

My changes are kept with the project's code but are not built into the app. They are there for another try once the two Qualcomm fixes still waiting have gone into llama.cpp, and llama.cpp itself fixes how that one calculation reads its input. I have not offered anything to llama.cpp myself.

## The details, for engineers

Everything above is the whole story. This section is the exact setup, for anyone who wants to repeat it or build on it.

- **Phone and driver.** OnePlus 13 (CPH2649, Android 16), Adreno 830, driver `V@0800.77`, which is newer than the 0.800.74 in [the original report](https://github.com/ggml-org/llama.cpp/issues/28635). ggml reports `int dot: 0 | matrix cores: none`.
- **Build.** llama.cpp at b12479, with Llama Bro's own patches 0001 to 0008. Three builds were compared: `vk-base` (that, with no changes), `vk-qc` (plus Qualcomm's three, `vk1` to `vk3`) and `vk-fix` (plus mine, `vk4`).
- **Qualcomm's fixes.**
  - [#30824](https://github.com/ggml-org/llama.cpp/pull/30824): RMS_NORM with a runtime loop count. Merged after the pin.
  - [#30826](https://github.com/ggml-org/llama.cpp/pull/30826): no subgroup arithmetic on Qualcomm's driver. Open and approved.
  - [#30821](https://github.com/ggml-org/llama.cpp/pull/30821): no 8-bit vector pack or unpack. Open.
- **The failure.** In `test-backend-ops -o MUL_MAT`, q4_K aborts at its first case when `mul_mat_vec_q4_k_f32_f32` pipeline creation returns `ErrorUnknown`, ending in an uncaught `vk::UnknownError`. q4_K is the mat-vec that Q4_K_M files (two of the three models here) need. The others (f16, q4_0, q8_0, q5_K, q6_K) abort after a few cases, and the cases that ran were wrong: the test allows an error of 0.0005, and they were off by 0.6 to 2.1. After `vk1` to `vk3`, MUL_MAT passes for f16 (298), q4_0 (104), q8_0 (105), q5_K (85) and q6_K (63).
- **The q4_K bisection.** `mul_mat_vec_q4_k.comp`. Variants without the scale unpack, quant unpack, `smin` or `sx..sw`, and with 16-bit A loads, still fail. An empty body, or one that reads only A, compiles. A body that reads one `data_b_v4` element of B fails. Reading B as two `data_b_v2` loads, or four scalars, compiles. Then q4_K passes MUL_MAT 116/116 and MUL_MAT_ID 110/110. The same SPIR-V compiles with a workgroup size below 32, on Mesa/Turnip, and on an Adreno 840 with a newer driver.
- **Lost device.** Large matmuls run at about 115 to 145 GFLOPS (about 0.5 s for m=4096, n=512, k=14336). Upstream submits every 200 GFLOP, about 1.7 s here, and the driver returns `ErrorDeviceLost`. Llama 3.2 3B loses it on a 512-token batch. `-ub 128` works, and so does `-ub 512` with at most 4 nodes per submission. ggml counts only matmul FLOPs, and the gated delta net counts as none, so for Qwen3.5 4B a 20 GFLOP cap is not enough: at `-p 512`, 100 nodes per submission lose the device and 64 do not. Decode for 32 tokens: 13.26 t/s at 100 nodes, 13.16 at 16, 11.76 at 1. A prompt-sized FLASH_ATTN_EXT, 32 to 64 queries over 1 to 2K keys, fails 12 cases and then loses the device. A decode-sized one takes 0.35 ms.
- **Patch `vk4`.** The q4_K mat-vec reads B as two `vec2` loads, for every vendor. On Qualcomm's proprietary driver only: at most 20 GFLOP and 16 nodes per submission, and FLASH_ATTN_EXT reported unsupported, so llama.cpp's automatic setting runs attention as MUL_MAT and SOFT_MAX. Every other op a Llama or Qwen3.5 graph uses passes all its cases.
- **Speed method.** The server runs with `-c 4096 -np 1 -b 512 -ub 512 --load-mode none`, plus `-dev none` (CPU), `-dev GPUOpenCL -ngl 99` or `-dev Vulkan0 -ngl 99`. Each run times the wait for `/health`, then sends one 668-token prompt and asks for a 128-token greedy reply. The arms rotate within each round. Three rounds, phone at thermal status 1 to 2.
- **What the patch costs.** On a Qualcomm driver, flash attention is off, so a quantised V cache cannot be used there, and a forced `-fa on` runs attention on the CPU. Vulkan's memory figure is still too high: 19 203 MiB on a 15.1 GB phone.

The full steps, counts and scripts are in [the experiment's write-up](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/vulkan-adreno/README.md), and the finding is [recorded here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f174). The decision to take Vulkan out of 1.0 is [recorded here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d31).
