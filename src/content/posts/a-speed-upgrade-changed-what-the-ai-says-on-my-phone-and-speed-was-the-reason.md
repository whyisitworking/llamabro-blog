---
title: A speed upgrade changed what the AI says on my phone, and speed was the reason
description: After I updated the program that runs the AI model, the same request gave a different story on the phone's AI chip. Two new settings made it read nearly twice as fast by doing its sums with rounder numbers, and those same two settings changed the words.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [testing, NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f218
  - docs/research/findings.md#f219
  - docs/decisions.md#d258
  - docs/decisions.md#d260
  - research/ph/hexagon2/results-2026-12-04.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, with nothing sent over the internet, and the kit other apps can use to do the same. The models are run by a free, open-source program called llama.cpp, and I move Llama Bro to its newest version every so often, as I describe in [an earlier post](/blog/how-i-move-the-app-onto-a-newer-engine-and-check-that-nothing-broke/). This post is about the latest move. After it, the AI on the phone wrote a different story when given exactly the same request. That led me to a claim I now hold: a speed upgrade that changes what the AI says is a change in behaviour, and the tests and the release notes should say so.

## The story that started differently

After the update, two of my phone tests failed. Each test gives the model a fixed request on the phone's AI chip (the chip built for AI work, called the NPU). It then compares the answer, word for word, with an answer saved from the original llama.cpp on the same chip before the update. I had set the request up so that the same request always gives the same answer.

It did not. One test asks for a short story, sixteen pieces of words long. (A model writes in small pieces, each roughly a word or part of one.) The story now began "The fog rolled in off the Atlantic". To rule out my own app, I ran the original llama.cpp on the phone by itself, with the same settings and the same requests. It gave exactly the new answers, so the mistake was not in my code. The new version of llama.cpp simply says something different on this chip.

I found the cause by turning the new version's settings off one at a time. Turning off either of two of them brought the old story back. Both are there for speed.

## What the speed cost, measured

Both settings make the chip do its sums with rounder numbers. A computer stores each number in a fixed amount of space, counted in bits. Fewer bits means the number is rounded more roughly, and the sums go faster.

- **The first setting, rougher multiplication.** The chip does its multiplications with 8-bit numbers instead of 16-bit ones.
- **The second setting, rougher in-between results.** The numbers the chip keeps partway through a calculation are stored in 16 bits instead of 32.

I measured them on a OnePlus 13 phone, with Qwen3.5 4B, one of the AI models you can download and run on a phone. Rougher multiplication made the chip read 43 to 53% faster, and rougher in-between results added 21%. "Reading" here means taking in what you give the model, before it starts to answer.

With the update, the chip takes in a long document nearly twice as fast as before, and writes its answer a little faster. The before-and-after figures are in [my benchmark report](/benchmarks/the-same-phone-the-same-models-before-and-after-one-software-update/). Reading speed is the one that matters most, [as I argued before](/blog/tokens-per-second-is-the-least-interesting-number/). It is a big gain, and the work is llama.cpp's.

Then I measured what the rounding did to the answers. As the standard to compare against, I used the same model on the phone's main processor (the CPU).

A model writes by picking, at each step, the piece of a word it thinks likeliest to come next. With rougher multiplication, the AI chip picked the same piece as the main processor about 95% of the time. With the old 16-bit multiplication, about 98%.

There is also a score for how well a model predicts real text, called perplexity: the more surprised the model is by each next word, the higher the score, so lower is better. On eight passages of text, the chip's score rose by 0.6 to 0.8%. That is less than one part in a hundred, a small change. Rougher multiplication caused all of this drift. Rougher in-between results caused none that I could measure, even though turning it off also brought the old story back.

I also had eight chat questions answered on the chip and on the main processor. Every answer was a proper answer. Wherever the chip picked a different word, the word the main processor picked had only just been the likeliest, a near tie. So this is not a broken model. It is a model that, in a few places, picks a different word that was almost as good.

## The claim

A change that makes a program faster but changes what it says is not a pure speed upgrade. It is a behaviour change that also happens to be faster, and it needs to be treated as one.

That means two things, and I did not manage the second one well.

**A test that checks an answer word for word has to be told whether the answer may change.** Mine checked word for word, so it failed, which was the right result. The wrong response would have been to switch the test off, or to replace the saved answers without looking at why they changed. I replaced both saved answers with the ones the original llama.cpp now gives, and I wrote down why in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f218).

**A release note has to say what moved, in both directions.** "Faster" was true of reading. It was not true of everything. Llama Bro can also read text aloud, using a speaking AI model on the same chip. That voice got slower with the new settings, because of the second one, rougher in-between results.

I measure the voice's speed as seconds of speech made for each second of work. My first measurement had it falling from 1.91 seconds of speech per second to about 1.55. That measurement was wrong, and I found out the same evening: the phone's battery was still hot, and a hot phone runs slower. With the battery cool, the new settings made 1.76 to 1.83 seconds of speech per second, and with the in-between results back at 32 bits, 2.02 to 2.05. So the cost to the voice is about 13%, and I do not yet know why.

I also have a check that fails if the voice makes less than 1.5 seconds of speech per second of work. I keep a rule that such minimums are only ever raised, never lowered. On the hot-battery numbers I broke that rule and lowered it to 1.4. Once the cool-battery numbers were in, I put it back to 1.5, and the checks now wait for the battery to cool too.

## The strongest objection

The objection is that the differences are tiny. Perplexity moved by under 1%, every answer was a proper answer, and a person reading the two stories would not call either one worse. An update that reads nearly twice as fast is worth a different word in a short story, and a test that cannot tolerate that is too strict.

I agree about the stories, not the conclusion. Whether the difference is acceptable is a decision, and the decision belongs to the person using the app, not to whoever updated llama.cpp. Someone who saves a model's answers and compares them later, or whose app has a test like mine, is affected by even a harmless change. And the same update made the voice slower, so "faster" was never one number.

I kept llama.cpp's new settings as they come, and I chose that after seeing four combinations of the settings side by side, with their speed, their effect on the answers and their effect on the voice. The cost is that an app using Llama Bro cannot choose the more exact 16-bit multiplication through it. That is a limit I have written down in [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d258).

One phone and one model were measured, and the numbers on answer quality come from eight short passages of text and eight chat questions. They show the size of the effect on this chip, not what every chip does.

## The details, for engineers

The story is complete without this section. The new defaults at llama.cpp build b12979 are `GGML_HEXAGON_MM_SELECT=3` (an 8-bit integer matrix multiply, with the activations quantised on the fly) and `GGML_HEXAGON_OPLOWER=1` (32-bit intermediates lowered to 16-bit). Setting `MM_SELECT=2` or `OPLOWER=0` on its own brings the old greedy story back; `FA_SELECT=2` does not. On Qwen3.5 4B the 8-bit matmul gives +43% (Q4_K_M) to +53% (Q4_0) of the prefill gain and the lowering +21%. Against the CPU's logits (llama-perplexity, 8 chunks of 512 tokens), the defaults give perplexity +0.8% (Q4_K_M) and +0.6% (Q4_0) and the same top token 95.9% and 94.6% of the time, against 97.8% and 98.1% for `MM_SELECT=2`; the lowering adds no measurable drift. Upstream documents the trade, and `MM_FWHT=1` halves the KL divergence for 9% of prefill. The speech check's floor went to 1.4 and back to 1.5 ([the amended decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d260)). The full tables are in [the results file](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/ph/hexagon2/results-2026-12-04.md).
