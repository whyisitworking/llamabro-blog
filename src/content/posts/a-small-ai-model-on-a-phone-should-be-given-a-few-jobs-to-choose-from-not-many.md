---
title: A small AI model on a phone should be given a few jobs to choose from, not many
description: An app can let an AI model ask it to do jobs, such as looking up the weather. Other people's papers say small AI models pick the right job less often as the list of jobs gets longer, and that a shorter list saves time and power. I have not tested that on a phone. Here is why Llama Bro gives a model only a few jobs at a time anyway.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [tools, llama.cpp, methodology]
sources:
  - docs/research/findings.md#f141
  - docs/research/findings.md#f139
  - docs/research/findings.md#f135
  - docs/decisions.md#d61
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app and the kit other apps can use to run AI models on an Android phone itself, with nothing sent over the internet. An app built on it can give the model a list of jobs it may ask the app to do, such as looking up the weather. These jobs are called tools. The model asks for one, the app does the job and hands back the result, and the model writes its answer.

My claim is that a phone app should offer a small model only a few tools, each described well, and should choose them before the conversation starts. The more tools an app offers, the more often a small model picks the wrong one. That part rests on other people's published tests, not on mine: I have not tested it on a phone.

## What the papers say

This section is other people's work. I read the papers; I did not run their tests again.

- One paper tested models running on small devices. Instead of offering the model every tool, it offered only a few that fit the question. The model picked the right tool more often, took up to 70% less time and used up to 40% less power.
- Several tests report that models pick the right tool less often as the list of tools grows, and that small models suffer most. One of them started with fewer than 10 tools and went up to 20. Every model got worse along the way, and the small ones got worse most.
- One recent paper argues the cause is not how many tools there are but how much text they add. Every tool is written out, in words, in the instructions the model reads before it answers. A long list means a lot to read. If that is right, I think it follows that a few tools with very long descriptions might be no better than many tools. That conclusion is my reading, not the paper's.

The model picks a tool by reading its description: text written by the app's developer, saying what the tool does. A developer guide asks for every tool to have one. One of the papers found that how long and how good a description is makes a difference. Another test, with 158 tools, found that long descriptions on that many tools hurt the choice rather than helped it.

## What I found in the code

My own work gives a reason to settle the list early. None of it is a test of how well a model picks tools.

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. I read how it hands the tools to the model. For each tool it passes on three things: the name, the description, and what information the tool needs to do its job (for a weather tool, that might be the name of a town). Anything else the app writes about a tool, such as a note on what its result will look like, is dropped and never reaches the model.

Take Qwen3.5, one of the families of AI models you can download and run on a phone. For Qwen3.5, the list of tools goes at the very start of the text the model reads, before the instructions and before the chat.

That placement has a cost. Before it answers, the model reads the whole chat, word by word, from the beginning, and reading takes time. To save that time, llama.cpp remembers how far the model has already read. When you send a new message, only the new part has to be read. But what the model makes of each word depends on every word before it, so the remembered reading is only good while the beginning stays the same. Change the tools in the middle of a chat and the beginning changes, so the phone has to read the whole chat again from the first word.

I have not timed a change of tools. I have timed that same re-reading in another test. It ran on my phone's AI chip, the part of the phone built for running AI models, separate from its main processor. The chat was 3,074 pieces of words long, a few pages of text (a model reads in small pieces, each roughly a word or part of a word). It [took 3.5 seconds to read again from the beginning](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f135), and a longer chat takes longer.

So offering fewer tools helps the model choose, and changing them in the middle of a chat makes the phone re-read the whole chat. The way to have both is to pick a small set of tools when each conversation starts, and keep it until the conversation ends.

## What Llama Bro does

That is what [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d61) says. An app sets its tools for one conversation at a time, and does not swap them during it. Every tool must have a description, because that is what the model chooses by.

Each piece of information a tool needs, such as the town for the weather tool, can have a description of its own too, but it does not have to. A clear name, such as "town", often says enough already, and every description is more text the phone has to read before it can answer.

Because llama.cpp drops anything else the app writes about a tool, the model is never told what a tool's result will look like. If that matters, it has to go in the tool's own description.

## The strongest objection

An app with twenty useful tools would be a better app than one with five. If I tell developers to offer few, I am telling them to build less.

I think that is partly right. The papers do not say tools are bad. They say a small model chooses worse as the list grows, and the one paper that tested a shorter list found it helped. That is about how many tools are offered at once, not how many exist. An app can have twenty tools and show the model the four that fit this conversation. That is more work for the app, and it means someone has to decide which four. I would still rather do that than hand a small model all twenty and hope.

The other weak spot is mine. The papers used other models and other devices, and one of them blames the amount of text rather than the number of tools. I have not run a test on my phone with five tools against twenty. Until I do, this is a design choice built on other people's measurements, plus my reading of the code and one timing that says re-reading a chat is not free.

## The details, for engineers

The story above is complete without this section.

- Parsing a request's tools keeps `name`, `description` (default empty), `parameters` and `defer_loading`. Anything else on a function, such as the `response` declaration Gemma 4's template can render, never reaches the model. Most templates write each tool as JSON, so a missing description is simply absent; Gemma 4 writes an empty one. [The record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f139) has the file and line references, read at llama.cpp build b12352.
- Qwen3.5's template writes the tools before the system message, so a change to the tools changes the first tokens.
- The 3.5 seconds is a full prefill of 3,074 tokens on Qwen3.5 4B on the NPU (906 t/s, context 8192), timed after a reload in the slot-restore test, not during a tool swap. A swap that changes the first tokens leaves no cached prefix, so it costs the same full prefill.
- The papers: arXiv 2411.15399 (fewer, relevant tools), 2603.11495 (degradation from under 10 to 20 tools), 2605.24660 (prompt length rather than count), 2510.24563 (158 tools), 2412.15660 (description ablation). [The summary record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f141) says: not measured on the phone.
