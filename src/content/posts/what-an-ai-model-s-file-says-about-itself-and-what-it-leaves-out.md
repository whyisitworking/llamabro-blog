---
title: What an AI model's file says about itself, and what it leaves out
description: One AI model's download carries 48 labelled facts about itself, enough for an app to tell what the model can do once it has opened it. It does not carry everything, so my demo app still keeps a short list.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [GGUF, Choosing models, Llama Bro]
sources:
  - docs/research/findings.md#f16
  - sdk/README.md#loading
  - sdk/README.md#pictures-and-speech
  - docs/research/findings.md#f17
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/models/Catalog.kt
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/chat/ModelSenses.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, and the kit other apps can use to do the same. An AI model, the thing that writes a chatbot's answers, comes to the phone as one big downloaded file. If you build an app that lets people pick a model, you soon want to know things about each one: how long a conversation it can hold, whether it can look at photos, how it expects a chat to be laid out. The obvious way is to keep a list in your app, one row per model, and update it by hand. I found that a good part of that list is not needed, because the model's file already says. Not all of it, though.

## What is in the file

A model is mostly a huge set of numbers, worked out when it was trained. The file holds those numbers. It also carries a set of labelled notes about the model itself, the way a photo on your phone carries the date it was taken and the camera that took it. An app can read every one of those notes.

I looked inside one file: Qwen3.5 4B, one of the AI models you can download and run on a phone. The "4B" means it is made of four billion numbers. The copy I used comes from Unsloth, a group that repackages models so programs like mine can run them. Its file has 48 of these labelled notes. Among them:

- **Which family it belongs to.** The file names its design.
- **How long a conversation it was built to hold.** A model reads and writes text in small pieces, roughly a word or part of a word each. This one was built to keep 262,144 of those pieces in mind at once.
- **Whether it has a part for guessing ahead.** The file says it does: a part built to guess the words after the next one.
- **How its insides are arranged,** and that the arrangement mixes more than one kind of building block.
- **How it cuts text into pieces,** how it expects a chat to be laid out, its licence and the project it was built from.

None of that came from a table I wrote. It came from the file.

## What the app does with it

Before a model can answer anything, an app has to open its file and get it ready. Once that is done, my kit hands the app a short summary read from those notes: how long a conversation the model can hold, whether it can look at photos or listen to sound, and which voices it has if it can speak. Every other note in the file is there too, by its label.

So a screen can show or hide a photo button, or a microphone, by asking the model it has just opened, instead of looking it up in a list the app keeps.

## What the file does not say

That is not everything an app needs. The same file has no recommended settings in it: the values a model's makers suggest for things like how adventurous its answers should be. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f17) says those values have to come from the app itself or from a list kept for it.

My own demo app keeps exactly such a short list. For each model it knows by name, it holds a friendly name, who made it, what it is best for, its size, and the settings its makers recommend on the page where they publish it. The list is a fallback. Say the app has to decide whether to show the photo button for a model it has not opened yet. It first uses what it read from that model's file once the file was on the phone, or what the model reported about itself the last time it was opened. Only when it has neither does it go to the list. Once the model is open, it asks the model.

So the claim I can stand behind is narrower. What a model can do can be read from its own file once it is opened, and an app does not need to keep that by hand. A list is still worth keeping for what the file leaves out. [The finding about the file](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f16) is on GitHub.

## What I did not test

This is what the file says about itself, read once from one model. I did not check the notes against how the model behaves, and I looked inside one file, so I cannot say whether other people's files carry more notes, or the settings this one leaves out.

## The details, for engineers

The story above is complete without this section.

- The file format is GGUF, and the labelled notes are its metadata keys. The copy is Unsloth's Qwen3.5 4B GGUF, with 48 entries.
- The architecture is `qwen35`. The trained context is 262,144 tokens.
- `nextn_predict_layers` is 1: the model carries a multi-token prediction head. The file also records a hybrid SSM layout, one not made only of the usual kind of layer.
- The tokenizer, the chat template, the licence and the base model are all in the metadata too.
- After a load, Llama Bro's SDK returns `model.info`: typed fields (trained context, `supportsVision`, `supportsAudio`, `voices`) plus every metadata key as a string.
- The demo's `Catalog.kt` holds, per known model, a display name, maker, best use, size and the sampling settings from the model card. `ModelSenses.kt` decides what an unloaded model can do from its remembered header or its last load, then the catalog, and from `model.info` once it is loaded.
