---
title: Changing one line of code let the phone's AI chip read a long instruction 61% faster
description: With one speed-up feature switched on, the AI chip in my phone took about 5 seconds to read a long instruction before it could start to answer. Changing one line of code cut that to about 3, and the answers changed no more than they normally do. Later the free program my app is built on got a different fix, and I no longer needed mine.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f149
  - docs/research/findings.md#f163
  - docs/research/findings.md#f218
  - docs/decisions.md#d80
  - docs/decisions.md#d256
  - research/ph/delta-net/upstream-notes.md#speed-result-2026-11-15
derived:
  - { value: "5", from: "2071 / 406" }
  - { value: "3", from: "2071 / 654" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, and the kit other apps can use to do the same. When you send a model a long instruction, it first reads all of it, and only then starts to write its answer. While it reads, you wait for the first word to appear.

On the phone's AI chip, with one speed-up feature switched on, that wait was about 5 seconds for a long instruction. Changing one line of code brought it down to about 3.

## The short version

- One speed-up feature made the phone's AI chip slower at reading long instructions.
- A safety check sent all the reading down a slow route whenever that feature was on. For a long instruction it did not need to.
- Loosening that check, a change to one line of code, cut the wait from about 5 seconds to about 3. The answers changed no more than they normally do.
- Later, the program my app is built on got a different fix that made mine unnecessary, so I dropped my line.

## What went wrong

The feature is called guessing ahead. While the model writes its answer, it guesses the next few words at once and checks them together. When the guesses are right, the answer appears sooner. When a guess is wrong, the model has to undo it.

The program that does the work of running the model is llama.cpp, a free, open-source program, and Llama Bro is built on it. On the AI chip it can read an instruction by a fast route or a slow one. The fast route does not keep what the model would need to undo a wrong guess. So a check in llama.cpp sent all the reading down the slow route whenever guessing ahead was on.

For a long instruction, llama.cpp's own rules allow the fast route. They for this step say that when it reads a long stretch at once, only the end result has to be kept, and llama.cpp already uses the fast route that way on another maker's chips. My one line loosens the check, so that a long instruction takes the fast route even with guessing ahead on. I had first written a bigger change that got the same speed a harder way; the one line replaced it.

## What I measured

All of it was on one phone, a OnePlus 13, with one model, Qwen3.5 4B, one of the AI models you can download and run on a phone. A model works in small pieces of words, roughly a word or part of one, and I count everything below in those pieces. The instruction was 2,071 pieces long. I used llama.cpp on its own, without my app around it, in three versions: unchanged, with my earlier bigger change, and with the one line. Guessing ahead was on. I ran three rounds and changed the order of the versions each round. This is how fast the phone read the instruction:

```sketch
kind: bars
alt: "Reading speed on the phone's AI chip with guessing ahead on: 406 pieces a second unchanged, 651 with the bigger change and 654 with the one-line change."
caption: Qwen3.5 4B on a OnePlus 13's AI chip, a 2,071-piece instruction, the mean of three rounds.
unit: pieces a second
bars:
  - { label: Unchanged, value: 406, tone: soft }
  - { label: The bigger change, value: 651, tone: warm }
  - { label: The one-line change, value: 654, tone: warm }
```

In waiting time: unchanged, reading this instruction took about 5 seconds. With either change it took about 3. That is 61% faster with the one line and 60% with the bigger change. I count the two as equally fast: they differ by 0.5%, while the one-line version on its own ranged from 610 to 691 pieces a second from one round to the next.

With guessing ahead off, the check is not used, so the one line should make no difference, and it made none worth counting: 907 pieces a second unchanged, 899 with it, from one run each.

## Does it change what the model says?

A speed-up that changes the answers is not a speed-up. I sent the model 19 instructions, the longest about eight thousand pieces, and compared its answers word for word.

Some change is normal. With llama.cpp unchanged, simply switching guessing ahead on changed 3 of the 19 answers. Then I compared llama.cpp unchanged with guessing ahead off against the one-line change with guessing ahead on. 17 of the 19 answers were word for word the same. So my line, together with the feature, changed no more than the feature does by itself.

Where answers did differ, it was at a word where the model's two best choices were almost tied, and it picked the other one.

## Later, on a newer version

llama.cpp keeps changing, and every so often I move Llama Bro onto a newer release of it. After one such move I measured again. The one line still worked, and reading went from 388 to 648 pieces a second, 67% faster. The phone was a little warmer in these runs, so I would not compare this percentage closely with the first one.

## What I did with it

I replaced the bigger change with the one line. I meant to offer it to the people who look after llama.cpp, so that it could become part of llama.cpp for everyone.

Someone had already offered them a different fix, which takes away the reason for the slow route altogether. I tried that fix on the phone in November, the day after my own test and before it was part of llama.cpp. With guessing ahead on, it read at 847 pieces a second, against 672 with my one line and 396 with neither in that same test. (Those last two are a little different from the 654 and 406 above because they come from a separate set of runs.) On 4 December that fix was part of the newer llama.cpp I moved Llama Bro onto. My line could no longer make any difference, so I dropped it.

One phone, one model, one instruction. The full records are [the measurement](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f149), [the newer version](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f163), [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d80) and [dropping it](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d256).

## The details, for engineers

The story above is complete without this section.

In build b12352 the Hexagon backend runs the gated delta-net layer on its fast chunked kernel only when K == 1. Guessing ahead here is multi-token prediction with K = 4, so prompts fell to the slow recurrent kernel, which keeps a state snapshot per drafted token for rollback. ggml's contract says that when `n_tokens > K` only slot 0, the final state, is guaranteed, and CUDA's chunked kernel already relies on that. The change lets the gate also accept `n_tokens > K`:

```text
(K == 1)  ->  (K == 1 || n_tokens > K)
```

The bigger patch it replaced was a head/tail split: each batch went to the chunked kernel except its last token, which went to the recurrent one. That split made the graph depend on the batch size, which upstream had removed; the one-line gate is backend-only and leaves llama.cpp's batching alone, which is why it was the version to propose upstream.

Not covered: whether the rollback snapshots stay valid when a draft's tail shares a batch longer than K, and a `test-backend-ops` case with `n_tokens > K`.

On the newer build the phone reported thermal status 1 rather than 0, hence the caution about the 67%.

Upstream's fix is GDN replay (#31669): with MTP the delta-net keeps no K snapshots and replays the kept tokens instead, so every gated delta-net call passes K = 1 and the gate never sends a prompt to the recurrent kernel. At b12979 it is merged; the patch still applied but could no longer take effect, and it was dropped from the SDK.
