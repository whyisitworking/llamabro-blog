---
title: When an AI model asks for a tool that does not exist, what should the app do?
description: A chat app can give an AI model small tools to use, such as a weather lookup. Sometimes the model asks for one the app never gave it. Four libraries handle that four ways, and I changed mine to match the first.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [tools, llama.cpp, methodology]
sources:
  - docs/research/findings.md#f140
  - docs/decisions.md#d62
  - docs/decisions.md#d83
  - sdk/README.md#tools
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. An app built with it can give the model tools: small pieces of the app's own code that the model can ask to run, such as a weather lookup. The model asks for a tool by its name, the app runs it, and the result goes back to the model so it can finish its answer. This note is about the day the model asks for a name the app never gave it. Small models, the kind compact enough to run on a phone, do this: they sometimes make up a tool name.

The question is what the app should do next. Four well-known libraries (ready-made code that developers build chat apps with) answer it in four ways.

## What others do

- **llama.cpp's own web chat.** llama.cpp is the free, open-source program that does the work of running the model, and Llama Bro is built on it. It comes with a chat page you open in a web browser. When the model asks for a tool that does not exist, that page sends back a short error as the tool's result: `Error: Unknown tool:` followed by the name the model asked for. Then it carries on. The model reads the error and can try again.
- **LangGraph**, a library for building AI assistants, does the same, and its error also lists the tool names that do exist.
- **The Vercel AI SDK**, a kit for adding AI to apps from the company Vercel (SDK is short for software development kit), stops with an error, unless the app adds a repair step of its own.
- **The OpenAI Agents SDK**, OpenAI's own kit for building AI assistants, stops the whole task with an error. Someone proposed a change to send the mistake back to the model instead, and the project turned it down. The record I worked from does not say why.

## What mine did

The part of Llama Bro that runs tools was copied from llama.cpp's web chat, but it missed this case. Some tools are meant to be handled by the app itself, outside that part. For those, Llama Bro pauses the model's answer and waits for the app to hand back a result. When the model asked for a name with no tool behind it, Llama Bro treated it like one of those and paused. But the app had no such tool, so no result was ever going to come. To the person using the app, the chat just stalled partway through an answer.

## What I decided

I follow the web chat. When the model asks for a name that does not exist, it gets that same short error as its result, and it carries on with its answer. The reasoning is short ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d62)): a small model that invents a tool name can then recover instead of stalling the chat.

I did not copy LangGraph's list of the names that exist. The web chat does not send that list, and I want to measure whether it helps before I do something different. I have not measured it.

The same decision covers a tool asked for with something wrong in what the model filled in, such as a city name left out of a weather lookup. The model gets `Error: invalid arguments`, usually with the reason, and can try again.

## What this note does not show

I read the four projects' code and documentation. I did not measure how often a small model gets back on track after the error, or how often it keeps asking for the same missing tool. So this note shows what each project does, not which choice works best on a phone. [The finding behind this](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f140) has the places in each project's code.

## The details, for engineers

The note is complete without this section.

- The web chat's error is `Error: Unknown tool: <name>`, sent as that call's result.
- In Llama Bro, a tool the app handles itself is a manual tool. An unknown name found no handler and was counted as pending, so the turn stopped with `ToolCallsPending` for a call the app never registered.
- A tool asked for with arguments that don't decode gets `Error: invalid arguments`, with the reason when it is one of kotlinx-serialization's own decode errors ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d83)).
- If you add tools yourself, the Kotlin side is described under Tools in the [SDK README](https://github.com/whyisitworking/llama-bro/blob/main/sdk/README.md#tools).
