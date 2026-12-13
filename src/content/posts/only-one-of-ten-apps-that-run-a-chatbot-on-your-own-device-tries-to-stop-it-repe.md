---
title: Only one of ten apps that run a chatbot on your own device tries to stop it repeating itself
description: I read the documents of ten apps that run an AI chatbot on your own computer or phone. One switches on a guard against the chatbot repeating itself, and four put no limit on how long a reply can run. A phone app should end a stuck reply on its own.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [Llama Bro, defaults, sampling]
sources:
  - docs/research/findings.md#f136
  - docs/research/findings.md#f113
  - docs/decisions.md#d60
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/models/Catalog.kt
derived: []
asides: []
---

A phone app that runs an AI chatbot should end a stuck reply by itself, without waiting for the person to press Stop, the button that ends a reply by hand. Of ten well-known apps that run a chatbot on your own device, four let a reply run with no limit from the start, and only one switches on a guard against repeating. I think that is the wrong way for a phone app to start out.

I build [Llama Bro](/projects/llama-bro/), an app that runs AI chatbots on an Android phone with nothing sent over the internet. The AI behind a chatbot is called a model: a large file of numbers that the app downloads and then runs. Before deciding how Llama Bro's settings should start out, I read how ten other apps of this kind behave. They were Jan, GPT4All, Ollama, LM Studio, Open WebUI, KoboldCpp, PocketPal, ChatterUI, Google AI Edge Gallery, and llama-server. That last one is the free program that does the work of running the model inside Llama Bro, and it can also be used as an app on its own. I read the instructions each app publishes for its users, and for a few of them the program's own code, on 14 November 2026. This was reading, not testing.

## What the ten do

Two settings matter here. Both belong to a group of settings that shape how a model picks its next words, which programmers call sampling settings.

The first is a limit on how long a reply may be. Without one, a chatbot that never reaches a natural end keeps writing. Jan, Ollama, llama-server and PocketPal have no limit when you first start them. GPT4All stops a reply at 4,096 tokens, which are the small pieces of words a model writes in, roughly a word or part of one each. Google AI Edge Gallery stops at 1,024 or 4,096 depending on the model. For the other four, my notes do not record whether a reply has a limit.

The second is a repeat guard: a setting that makes a model less likely to say again what it has just said. In what I read, only GPT4All has one switched on from the start. For the rest, the documents and code I read showed none switched on until a person turns it on.

## Why it matters more on a phone

A small model, the kind that fits on a phone, can get stuck. I tried the smallest model Llama Bro suggests, Qwen3.5 0.8B, on a OnePlus 13. The "0.8B" means it is made of 0.8 billion numbers, which is small for a model. On three tries out of four at one simple question, it wrote the same thing again and again until I pressed Stop. [I told that story in an earlier post](/blog/the-smallest-model-on-my-phone-kept-repeating-its-answer-until-i-pressed-stop/). The people who made the model warn that this size gets stuck more than its larger siblings.

That is one model, one phone and one question, so I am not saying how often it happens in general. What it showed me is that getting stuck is an ordinary event for a model of this size, not a rare one, and that with no limit and no guard, Stop is the only way out.

## Why a limit is the right fix

A repeat guard only makes getting stuck less likely. A length limit ends it. A model that still gets stuck stops at the limit, instead of whenever someone gives up.

The background reading for this decision found that chatbot services that run on a company's own computers, rather than on your device, always cap how much a reply may write. So a limit is not an odd thing to ask of an app.

So in Llama Bro every reply has a limit: about 2,000 tokens for the answer. Some models can also be set to think in writing before they answer, and Llama Bro's Think setting chooses how much of that they do; that thinking gets its own extra allowance on top. A reply that reaches the limit is kept, and the app marks it "Stopped at the length limit." The settings that shape how each suggested model picks its words also start at the values the people who made that model recommend, rather than at one set of values for every model. For Qwen3.5, those values include a guard against repeating.

## The fair objection

The strongest objection is that a limit cuts off an honest long answer. A person who asked for a long story or a long piece of code does not want it stopped halfway.

That is true, and a bare limit would be a bad way to start. One thing makes it acceptable. A reply that stops at the limit shows a Continue button, and one tap on it makes the model carry on writing from where it stopped. A long answer that was merely long costs one tap. A stuck one ends at the limit, and the person is told why it stopped instead of waiting. The limit can also be changed in the app's Settings, including to no limit.

Of the ten, only KoboldCpp's instructions describe a way to continue a cut reply, and LM Studio has one in a mode meant for programmers. A limit without a way to continue would be the version of this that deserves the objection.

## What I did not check

Some things the documents did not show me. The pages describing LM Studio's settings screen, and how to put those settings back the way they started, were missing. I did not check the boxes on the chat page that llama-server can show in a web browser, the settings PocketPal keeps for a single chat, or the settings ChatterUI starts with. So ChatterUI could have a guard switched on that I did not see, and any of these apps could be doing more than its instructions say. Treat "only one of ten" as what the documents and code I read said on 14 November 2026.

If you build one of these apps, the choice is yours. For a phone, I would start with a limit and a way to continue, and let people turn the limit off.

## The details, for engineers

The argument above is complete without this section.

- GPT4All's guard is a repeat penalty of 1.18, on by default. None of the other nine had a repetition guard on by default in what I read.
- Llama Bro's limit is about 2,000 tokens for the answer plus the Think level's budget: 2,048 at Off, 2,560 at Quick, 4,096 at Balanced, 8,192 at Deep.
- Continue sends the chat with the cut reply as its last message, and llama-server goes on writing it, its thinking or its answer.
- Each suggested model's sampling values come from its model card, per mode where the card differs (Qwen3.5 thinking and not). For Qwen3.5 the guard is a presence penalty.
