---
updatedDate: 2026-12-13
sources:
  - BENCHMARKS.md#two-models-on-each-chip
  - BENCHMARKS.md#six-models-230m-to-4b
  - research/bench/results.json
  - research/bench/README.md#what-each-arm-asks
  - research/bench/README.md#rounds-and-cooling
  - docs/research/findings.md#f225
  - docs/research/findings.md#f224
derived:
  - { value: "9", from: "1701 / 184" }
  - { value: "36", from: "1701 / 47.4" }
  - { value: "27", from: "4517 / 166" }
  - { value: "3", from: "17.7 / 5.8" }
  - { value: "1.2", from: "2000 / 1701.4" }
  - { value: "42", from: "2000 / 47.4" }
  - { value: "7", from: "128 / 17.4" }
  - { value: "11", from: "128 / 12.0" }
  - { value: "6", from: "1703.1 - 1697.2" }
asides: []
---

## How to read this report

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for running AI models on an Android phone itself, with nothing sent over the internet. A phone has three parts that can do that work: its main processor (CPU), which runs everything else on the phone too; its graphics chip (GPU), which draws what is on the screen; and a chip built for AI (NPU), which I call the AI chip. This report times the same job on each of the three, on one phone, a OnePlus 13.

The job is a long message. The model is handed a document a few pages long and asked to summarise it. Two models did the job: Qwen3.5 4B and LFM3-Omni 2B, two AI models anyone can download and run on a phone. The number in each name is its size. A model is made of numbers, and "4B" means about four billion of them.

A model reads and writes in small pieces of words, called tokens: roughly a word or part of one. So speed here is counted in pieces of words a second, and higher is faster. There are three things to time:

- **Reading** is taking in the document: about 2,000 pieces of words (2,000 for Qwen3.5 4B, 2,019 for LFM3-Omni 2B).
- **Writing** is producing the summary, up to 128 pieces of words.
- **Loading** is the wait, in seconds, after you pick a model and before it is ready to use, while the phone gets the model ready on the chosen chip.

Each test ran three times, and I call each of those a try. Every try started the model from scratch. Each figure below is the middle one of the three tries, when they are put in order.

These are the same measurements as the "after" half of [another report](/benchmarks/the-same-phone-the-same-models-before-and-after-one-software-update/), which compares this phone before and after an update to the software that runs the models. This report asks something else: with the newer software, which part of the phone does each job fastest, and how much does each one vary from one try to the next.

## What the numbers say

**Reading is where the three differ most.** Qwen3.5 4B reads at 1,701 pieces of words a second on the AI chip, 184 on the graphics chip and 47.4 on the main processor. That is about 9 times the graphics chip and about 36 times the main processor. For this document it is the difference between waiting about 1.2 seconds and about 42 seconds. LFM3-Omni 2B shows the same gap: 4,517 on the AI chip, 485 on the graphics chip and 166 on the main processor, about 27 times.

**Writing differs far less.** Qwen3.5 4B writes at 17.4 pieces of words a second on the AI chip, 14.1 on the graphics chip and 12.0 on the main processor. For LFM3-Omni 2B the three are 42.5, 35.0 and 34.4. On the AI chip, Qwen3.5 4B takes about 7 seconds to write a full summary, longer than it took to read the document. On the main processor it is about 11 seconds of writing after about 42 of reading.

**Loading is slowest on the graphics chip.** Qwen3.5 4B takes 5.8 seconds to load on the AI chip, 8.2 on the main processor and 17.7 on the graphics chip, about 3 times the AI chip. LFM3-Omni 2B takes 2.3, 2.9 and 10.0.

**The AI chip is also the steadiest.** Over the three tries, Qwen3.5 4B's reading on the AI chip stayed between 1,697.2 and 1,703.1 pieces of words a second. On the graphics chip it ranged from 140.5 to 187.1, and on the main processor from 42.6 to 59.0. LFM3-Omni 2B on the main processor varied most. Its slowest try read at 72.7 pieces a second, where the middle try read at 166, and its slowest try wrote at 3.5, where the middle one wrote at 34.4. My saved results keep only the slowest and fastest try for each figure, not which try was which, and they do not say why one try was so slow. That is why each figure here is the middle of three tries and not a single one.

## What not to conclude

- **Do not compare these numbers with my six-model report.** [That report](/benchmarks/six-models-npu-gpu-cpu-oneplus-13/) gives Qwen3.5 4B on the AI chip 985 pieces of words a second for reading. Here it is 1,701. The software is not the reason: both reports come from the same round of testing, on the same day (4 December 2026), with the same version of Llama Bro and of the software that runs the models. Two things did differ. The six-model test gave the model a shorter document, 532 pieces of words, and it timed each figure once instead of three times. Timing once cannot explain a gap that size, because here the AI chip's three tries were never more than 6 pieces a second apart. That leaves the length of the document as the difference, but no test in my records checks that on its own. So compare figures only within one report.
- **One phone is one phone.** Nothing here says how another phone, or another generation of chips, behaves.
- **The main processor's figures move with heat.** Before each test the phone waits until it has cooled down, but the main processor heats up while it works during the test itself. In a separate check with Qwen3.5 4B, it read at 58.6 pieces of words a second in one round of tests and 42.2 in the next ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f224)). Treat its 47.4 as roughly that, not exactly that.
- **Only two models were tested.** Another model, built in a different way, may not follow the same pattern. If you are putting a model in an app, time the exact model file you plan to use.

## The details, for engineers

The report is complete without this section. Llama Bro is like LM Studio, but for a phone. The run is `bench.sh speed` with three rounds at llama.cpp b12979, SDK `20345348`, OnePlus 13 (SM8750, Android 17), 2026-12-04. Each arm (`qwen-npu`, `qwen-gpu`, `qwen-cpu`, `lfm-npu`, `lfm-gpu`, `lfm-cpu`) loads a Q4_K_M model on one backend with a context of 8,192 tokens and no prompt cache, sends "Summarise the document above." after the document with thinking off and greedy sampling, and records llama-server's own prompt and reply timings. Every arm starts from a fresh process, the arm order reverses each round, and each arm waits for thermal status 1 or lower. The figures are medians; the [min, max] range of each is in `research/bench/results.json`. The six-model figures are the `ladder` mode of the same F225 run, so the same date, llama.cpp b12979 and SDK `20345348`: both sets of arms sit in one `results.json`, whose `meta` records that build and date, and `bench.py` refuses to merge modes from different builds. Each ladder arm is a single round, with a 532-token prompt and 64 reply tokens. The heat check alternated llama.cpp b12653 and b12979 on the CPU over two rounds, and the two builds read at the same speed overall; its 58.6 and 42.2 t/s came from different builds, b12979 in round 1 and b12653 in round 2.
