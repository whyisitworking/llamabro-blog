---
title: Testing an AI chat screen without a phone or an AI model
description: To check a chat screen that talks to an AI model, an app's tests needed a real phone and a downloaded model. A scripted stand-in for the model lets the same checks run on a developer's computer.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f39
  - docs/research/findings.md#f54
  - docs/decisions.md#d27
  - README.md#testing
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, and its main part is a library: ready-made code a developer puts inside their own app. A chat screen built on it shows what you type, shows the answer as it arrives, and handles the awkward moments, such as the conversation running out of room: a model can only hold so much of a chat at once, and a long one fills it. Those awkward moments are where a screen breaks. So a developer wants automatic tests for them: small programs that use the screen and check that it does the right thing, without a person tapping through it. I found that those tests could not run without a real phone and a real, downloaded AI model.

## Why they could not

An app gets its model and its conversation from the library, as ready-made pieces. Only the library itself can make those pieces. That is on purpose, and the reason is further down. But it means [a test cannot make a pretend one of its own](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f39) to hand to the screen. The only way to get the real pieces was to start a real model on a real phone.

## What I did instead

Inside the library there is one part that actually runs the model, which I call the engine. Everything else in the library, such as the code that keeps track of a conversation, passes its work to the engine and gets answers back.

So I added a small separate kit for tests, [described in one line on the project's front page](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/README.md#testing). It swaps the real engine for a stand-in. The stand-in runs no model. It simply gives back the answers a test has written for it in advance, like an actor reading from a script. The test says what the model will answer, and everything else runs as it does in the app.

[My note of that decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d27) gives two reasons for building it this way. The library's real conversation code runs on top of the stand-in, so a test checks that code, not a copy of it. And the library's own pieces stay locked, so that only the library can make them. That is what lets me add to them later without breaking anybody's app.

## What eight tests cover

I wrote [eight tests for the kit](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f54). As they stood on 2026-11-05, between them they check:

- a screen that gets a plain text answer.
- a model that asks for help. An app can let a model ask it to run a piece of the app's own code, called a tool, and use the result. The test checks that the app runs it.
- a conversation that runs out of room. The library has the model write a short summary of the chat so far, and the chat carries on from that. Each time the app sends something to the model and gets something back counts as one request, and this case took 6 requests, the one for the summary among them.
- the order in which the library tells the screen what is happening during an answer.
- asking for an answer in one piece, rather than watching it arrive bit by bit. The test checks that this gives an error when the model is cut off before it has finished.
- a question nobody wrote an answer for. It fails with the message "no reply scripted".
- how much room the conversation says it has.
- the details that come with a model's request for a tool. They are written in a fixed format, and some of them have lists or groups of further details inside them. The test checks that all of it is read correctly.

None of these needs a phone or a downloaded model.

## What this does not cover

A scripted answer is only what I scripted. These tests show that the screen and the library's conversation code behave when the model says a given thing. They say nothing about what a real model says, or how fast it says it. That still takes a phone.

## The details, for engineers

The note above is complete without this part.

In an app's test, from the README:

```kotlin
val fake = FakeLlamaBro { reply { content("Hello!") } }
val viewModel = ChatViewModel(fake.llamaBro)
```

The engine's interfaces are public, but only behind an opt-in marker at the error level, `@InternalLlamaBroApi`, so app code that touches them does not compile without `@OptIn`. The testing module opts in on `FakeLlamaBro` alone, and the eight tests use none of it. The API dump does not show the marker, so a reader of that file has to know the `internal` package is the seam. The SDK's own tests keep a separate fake for finer control: closes that block, races between cancelling and finishing, load progress.
