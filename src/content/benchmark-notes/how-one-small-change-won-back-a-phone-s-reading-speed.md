---
updatedDate: 2026-12-13
sources:
  - docs/research/findings.md#f7
  - docs/research/findings.md#f8
  - docs/research/findings.md#f6
  - research/p0/results/session1.md#t3-detail-npu-median-min-max-mtp-off-n4-rounds-mtp-on-n3
  - research/p0/results/session2.md#test-a-delta-net-patch
  - docs/decisions.md#d80
derived:
  - { value: "1.5", from: "564 / 388" }
  - { value: "0.9", from: "564 / 604" }
  - { value: "24", from: "9883 / 416" }
  - { value: "15", from: "9883 / 678" }
  - { value: "23", from: "(34.0 / 27.7 - 1) * 100" }
  - { value: "40", from: "(34.1 / 24.4 - 1) * 100" }
  - { value: "17", from: "(29.3 / 25.1 - 1) * 100" }
  - { value: "18", from: "(30.3 / 25.6 - 1) * 100" }
asides: ["3.5", "13"]
---

## How to read this report

When you ask an AI on a phone a long question, there is a wait before the answer starts to appear. That wait is the phone reading your question. This report is about a setting that made that wait almost twice as long on the phone's AI chip, and a small change I made that won most of the time back.

I tested one phone, a OnePlus 13, and one AI model, Qwen3.5 4B, which is one of the AI models you can download and run on a phone. It ran on llama.cpp, the free, open-source program that does the work of running the model. My app, [Llama Bro](/projects/llama-bro/), and the kit other apps can use to do the same, are built on it.

A model reads and writes in small pieces of words, roughly a word or part of one. Speeds here are pieces a second, so a bigger number is faster.

The setting is called drafting. It makes answers come out faster: the model guesses a few words ahead and checks the guesses all at once. The catch, as this report shows, is that it made the phone's AI chip slower at reading the question.

The table on this page shows two of the phone's chips: its AI chip (labelled NPU) and its main processor (labelled CPU). The story below is complete without the table.

## What to look at

**Drafting nearly halved how fast the AI chip reads.** With drafting off, a question of 564 pieces was read at 724 pieces a second. With drafting on, it was read at 377. The AI chip has a fast way of reading, but it only works when the chip takes the question one piece at a time. Drafting makes it take four at a time: the next piece and three guesses after it. So with drafting on, the whole question was read the slow way.

**My change brought most of the speed back.** It had the AI chip read the first part of each question the fast way, one piece at a time, and only the rest the way drafting needs. With drafting on, reading got 56% to 69% faster. You would notice it as a shorter wait before the answer starts:

- a short question of 564 pieces: about 1.5 seconds of reading before, about 0.9 seconds after;
- a very long question of 9,883 pieces: about 24 seconds before, about 15 seconds after.

**With drafting off, the change made no difference.** The reading speed stayed the same, within the small amount it varies from one run to the next anyway.

**The main processor read faster too**, by between 17% and 40% depending on the question and the round.

**The answers changed no more than before.** I asked the original and the changed program the same 19 test questions. 16 of the 19 answers came out word for word the same. Simply switching drafting on and off in the original program also leaves 16 of the 19 the same. So my change altered the answers no more than the original program already does by itself.

## What not to conclude

- This is one phone and one model. The speeds are not comparable with those in the [six-model report](/benchmarks/six-models-npu-gpu-cpu-oneplus-13/), which was measured a different way.
- The phone heats up and slows itself down after about four minutes of steady work on its AI chip. So I always ran the original and the changed program one right after the other, and only figures taken together should be compared.
- I no longer ship this change. A simpler one-line change took its place: it was as fast, and its answers moved even less from the original's. The figures above show the problem, not what Llama Bro ships now.

## The details, for engineers

The story above is complete without this section.

- **Build and setup.** One version of llama.cpp, Qwen3.5 4B, OnePlus 13, prompts of 564, 2,368 and 9,883 tokens. Drafting is MTP. "My change" is a Llama Bro patch to llama.cpp that splits each prompt so the first part goes through the NPU's fast single-token path and only the rest through the multi-token path drafting needs (each step carries the next token plus three draft tokens).
- **AI-chip (NPU) rows.** These are the original llama.cpp only, drafting off and on. The patched build has no NPU rows because its reading speed was measured but its writing speed was not. Its NPU reading figures, over three rounds with the two builds run alternately on the same three prompts, drafting on: 56%, 69% and 63% faster than the original for the 564-, 2,368- and 9,883-token prompts. Middle results: 388 against 604 tokens a second for the shortest prompt, 416 against 678 for the longest.
- **Drafting off.** The patched build's NPU reading speed stayed between 1.7% slower and 2.3% faster than the original's, which is within run-to-run noise.
- **NPU writing speed with the patch.** Not measured directly; only its change against the original: from 2.6% slower to 8.0% faster.
- **Main-processor (CPU) rows.** Two rounds, drafting on, original against patched. 564 tokens: 34.0 and 34.1 tokens a second patched, against 27.7 and 24.4 original (23% and 40% faster). 2,368 tokens: 29.3 and 30.3 against 25.1 and 25.6 (17% and 18%). The lab notes give one overall figure per prompt, 38% and 18%, but the 38% does not match its own two rounds, so use the per-round figures in the table.
- **Sessions.** The NPU rows and the CPU rows come from two separate testing sessions; compare NPU rows with each other and CPU rows with each other, not across. Thermal throttling starts after about four minutes of sustained NPU load.
- **Answer drift.** 19 test prompts; 16 of 19 outputs identical with and without the patch. On the per-token probabilities the model gives its chosen tokens, the 95th-percentile change was 0.038 or less with the patch. The unpatched llama.cpp moves the same values by up to 0.041 at the 95th percentile just from toggling drafting, because that switches the prompt onto the slow path; that toggle also left 16 of 19 outputs identical.
- **Six-model report.** Measured inside Llama Bro, each figure timed once, not over several rounds.
- **Replacement.** The patch was replaced by a one-line change to the condition in llama.cpp that decides when the NPU may use its fast reading path. It measured as fast, with smaller drift from the original.
