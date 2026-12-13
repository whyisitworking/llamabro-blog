---
title: Why I reused a finished program's code instead of writing my own
description: To run an AI model inside a phone app, I could have written the supporting code myself, or reused code that the makers of the free program underneath it already keep up to date. I reused theirs. Here is what my tests showed, and what it costs me.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [methodology, llama.cpp, Llama Bro]
sources:
  - docs/decisions.md#d12
  - docs/research/findings.md#f1
  - docs/research/findings.md#f2
  - research/p0/results/t1-sizes.md
  - research/p0/results/session1.md#verdict-d12-passes-on-every-test-run-so-far
  - research/p0/README.md#method
  - docs/architecture.md#35-trade-offs
  - CONTRIBUTING.md#ground-rules
derived: []
asides: []
---

When you can run someone else's well-kept code instead of rewriting it, run it, and pay for relying on it with tests. That is what I did in [Llama Bro](/projects/llama-bro/), my app for running AI models on an Android phone itself, with nothing sent over the internet, and the kit other apps can use to do the same. I think the measurements back it.

## The choice

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running an AI model. llama.cpp also comes with a ready-made program called llama-server. It runs on its own, and other programs send it questions over a network connection and get answers back.

A phone app does not want a second program running beside it and talking to it over a network. So I had two ways to get what llama-server already does.

The first was to write it all myself, on top of the core of llama.cpp. That core does one thing: it takes text in and writes text out. Everything a chat app needs around it would be mine to write and keep working:

- remembering the part of a conversation the model has already read, so it does not have to read it all again;
- a trick that makes answers arrive faster;
- letting a person send a picture;
- turning what the model writes into something the app can act on, such as a plain answer, a request for the app to do a task for it, or an answer laid out in a fixed form the app can read.

The written record of the decision puts the cost in one phrase: keeping all of that working "indefinitely".

The second way was to take the code llama-server itself uses for all of that and run it directly inside the app. That code does not care where a question comes from. The app hands it the question and gets the answer straight back, with no network in between. I call this the in-process version, meaning it runs inside the app itself, not as a separate program beside it ([the decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d12)).

I took the second. Writing it myself looks like being in control, but what I would really have got is a second copy of work other people already do and keep fixing.

## What it gave me

Reusing code is only a good idea if the copy behaves like the original. So I checked. I used one phone, a OnePlus 13, and one model, Qwen3.5 4B, one of the AI models you can download and run on a phone ("4B" means it is made of about four billion numbers). I asked llama-server and the in-process version the same 20 questions. I did that twice: once with the model running on the phone's main processor, and once on its AI chip, a part of the phone built for this kind of work.

The answers were identical, letter for letter, every time. On the AI chip, where I also measured speed and memory, those matched too. At its busiest moment the original used 744 MB of the phone's memory and the in-process version 742 MB. MB means megabytes, the unit app sizes and phone memory are counted in, and two megabytes apart is as good as the same. I also tried questions of different lengths. The in-process version was between 0.4% slower and 1.8% faster, each figure the middle of three or four tries. That is smaller than the difference between two tries of the original on its own ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f1)). I wrote the whole check up in [an earlier post](/blog/does-the-phone-app-answer-exactly-like-the-original-program/).

The features I did not want to write came with it, and they behaved the same as well. I had a chat of 13 messages: ten in one conversation, two in a second, then one back in the first. For each message, both versions agreed on how much of the conversation the model had already read and how much was new, and both gave the same answers ([the test's method](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p0/README.md#method)). The question with a picture in it got the same answer from both. So did the requests for the app to do a task, and the answers in a fixed form.

What I left out is the part of llama-server that talks over the network. That made the app a little smaller. Both versions share the same core files of llama.cpp, so the fair comparison is how much each adds on top of those. llama-server's own file, which holds the network part together with the code I reuse, is 6.25 MB. The in-process version, which holds the same reused code without the network part, adds 1.27 MB ([the sizes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p0/results/t1-sizes.md), [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f2)).

```sketch
kind: bars
alt: How much each adds on top of the llama.cpp files both share. llama-server's own file, with its network part, is 6.25 megabytes. The in-process version is 1.27 megabytes.
caption: How much each adds on top of the llama.cpp files both share, in megabytes, measured the same way.
unit: MB
bars:
  - { label: "llama-server, with its network part", value: 6.25 }
  - { label: The in-process version, value: 1.27, tone: warm }
```

So the app a person downloads is a few megabytes smaller, and I claim no more than that. What it did settle is that there is no size reason to keep the network part in a phone app.

## What it costs

The code I call was not made to be used this way. The makers of llama.cpp have not promised to keep it the same, and it changes often from one version to the next ([the design notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/architecture.md#35-trade-offs)). So any new version of llama.cpp can change it in a way my app is not ready for. The decision record calls my reliance on it small, and it is, but it is not zero.

I pay for it in tests. Every time I move Llama Bro to a newer llama.cpp, my code has to still work with it, and a set of checks has to pass. The checks ask my in-process version and llama-server the same questions and expect the same answers ([the project's ground rules](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/CONTRIBUTING.md#ground-rules)). That is work I do at every upgrade. Writing my own would have cost me that work and more, since I would also have had to write and keep fixing the code being checked.

## The strongest objection

A fair objection is that I tested one phone, one model and 20 questions, and that a quiet change in a later version of llama.cpp could break the match without my noticing. That is true. The check only covers the questions it asks, and in the earlier post I describe one mistake it could not see, because both sides made it.

But the answer to a check that is too narrow is a wider check. I can afford to run one at every upgrade precisely because I kept the original to compare against. Code I wrote myself would have nothing to be compared with. I would be testing my own opinion of how llama-server ought to behave.

## Where this stops

This is an argument about this case. The code was kept up by the same people who make llama.cpp, it already worked without a network connection, and I could measure the copy against the original. If one of those were missing, I would think again. It is not a rule that reuse always wins.

The code and the checks are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).

## The details, for engineers

The argument above is complete without this section. These are the exact terms.

- **What is reused.** llama-server's request-handling code, called directly inside the app rather than over HTTP. The decision record lists what a hand-written layer over the bare engine would have had to cover: the prompt cache (re-using what a conversation has already processed), speculative decoding (a speed-up that guesses several words ahead and checks them), pictures as input, and parsing the model's raw output into answers, tool calls and structured formats.
- **The check.** 20 requests, identical on the CPU and on the NPU (the phone's AI chip). Speed was compared across prompt lengths on the NPU. The 13 chat turns checked that both sides agreed on how much of each turn was new and how much was served from the prompt cache.
- **The sizes.** llama.cpp build b12052 for Android. Both figures were measured on the same build, with the same tool removing the debugging information from both files.
- **The upgrade rule.** On every llama.cpp upgrade, the code has to build against the new version, and the parity checks against llama-server have to pass.
