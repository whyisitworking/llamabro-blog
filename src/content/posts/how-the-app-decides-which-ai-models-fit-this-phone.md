---
title: How the app decides which AI models "fit this phone"
description: Llama Bro's model search has a "Fits this phone" switch. Behind it is one number, a limit on how big a model can be. Here is the number for 8, 12 and 16 GB phones, and the two ways the Hugging Face website can get it wrong.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [memory, Hugging Face, Llama Bro]
sources:
  - docs/research/findings.md#f176
  - docs/research/findings.md#f175
  - docs/decisions.md#d101
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself and the kit other apps can use to do the same. Its search finds models on Hugging Face, the website where people share them, and has a switch called "Fits this phone". Turn it on and the models too big for your phone drop out of the list. This post is about how the app decides that. It comes down to one number, and it is simple enough to work out by hand.

## The number

An AI model is a very long list of numbers. They are what the model learned when it was made, and they are the model. A "4B" model has four billion of them. While a model runs, the whole thing has to sit in the phone's memory, and I let it use half of the phone's total memory. That is a judgement, not something I measured on several phones.

The search results say how many numbers each model has, but not how big its file is. So the app guesses. The files people share for phones are squeezed to save space, and in [an earlier post](/blog/how-big-is-a-q4-k-m-file/) I found that, on average over six such files, each number takes 5.2 bits. A bit is the smallest unit of storage, and eight bits make a byte. A model counts as fitting when its guessed file takes less than half the phone's memory.

Turned around, that gives the most numbers a model can have and still fit:

| Phone memory | Memory a model may use | Most numbers a model can have |
|---|---|---|
| 8 GB | 4 GB | about 6.6 billion |
| 12 GB | 6 GB | about 9.91 billion |
| 16 GB | 8 GB | about 13.2 billion |

When the switch is on, the app sends this limit to Hugging Face along with what you typed, and the website sends back only the models under it.

## A model that sees pictures has a lower limit

Some models can look at a photo. They need a second file that does the looking, and on the four such models I measured, that file added 28.5% on average to the size of the model's main file. So for them the limit is the plain one divided by 1.285: about 5.1 billion numbers on an 8 GB phone, instead of 6.6 billion.

A picture model with between 5.1 and 6.6 billion numbers still shows in the list, marked "Too big". The other choice was to hide it, and that would also have hidden text-only models of that size, which run fine.

## The website only knows what each upload says about itself

Every model on Hugging Face was put there by someone, and each upload states its own count of numbers. The website filters on that stated count, and some counts are wrong.

Searching for "qwen", the name of one family of models, with a limit of 4 billion, the list included an upload with about 27 billion numbers, far too big. It states its count as 460,730,096, under half a billion. So it gets through the filter, and the "fits" or "too big" mark beside it is worked out from that wrong count, so it can say the model fits when it does not. Once you open the model, the app reads the real sizes of its files, and those put the mark right.

Some uploads state no count at all, and the website leaves them out whenever any size limit is set. I searched for "lora", a kind of small add-on people share for models. Of the first 100 results, 2 stated no count. With a limit of a trillion numbers, far more than any real model has, those two were gone from the list. So a limit, however large, hides them. To see such a model you set the size to "Any size".

I tested this on one day, 2026-11-20, so the website may have changed since.

## The details, for engineers

The table's memory figures are GiB: a phone sold as 8 GB has 8 GiB, a little more than 8 billion bytes. The limit is the largest parameter count `P` with `P × 5.2 / 8` below the budget in bytes, so about the budget times 8 / 5.2: 6,607,641,993 for a 4 GiB budget.

The Hub's `num_parameters` filter takes the limit as a plain integer: `max:4000000000` returned the same top five results as `max:4B`.

The limit is the largest parameter count `P` with `P × 5.2 / 8` below the budget. The code finds it by binary search over the row's own fit function, `Guess.fit`, rather than the closed form, so the limit and the "Too big" label cannot disagree on a text model. `GuessTest.theFitCapIsTheLargestParameterCountThatIsNotTooBig` checks that the limit is not Too big and one more is, on four budgets.

The 5.2 comes from six models and the 28.5% from the four of them that see images, all at one compression (`Q4_K_M`). A model far from them, such as one with a very large vocabulary, can be off by more. Nothing here models the memory a long conversation uses, so a model labelled as running well can still get a shorter conversation than the label suggests.

The half-of-memory budget is [a decision I wrote down](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d101); the limit and the Hub behaviour are in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f176).
