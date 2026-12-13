---
title: When the AI names a chat, the next answer barely waits, unless you interrupt it
description: Llama Bro asks the AI model on the phone to give each new chat a short title. On one phone, once a title was written, the next answer started almost as fast as with no title. A message sent while a title was still being written waited up to about 1.4 seconds longer.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f206
  - docs/decisions.md#d220
  - research/titles/qwen3.5-0.8b.log
  - research/titles/qwen3.5-4b.log
derived:
  - { value: "2.3", from: "2280 / 1000" }
  - { value: "0.9", from: "917 / 1000" }
  - { value: "3.2", from: "3150 / 1000" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for running AI models on an Android phone itself, with nothing sent over the internet. The app gives every new chat a short title, the way a chatbot names each conversation in its history list. The AI model on the phone writes that title, right after its first answer in the chat. That is extra work, done while you may already be typing your next message. So I measured how much longer it makes you wait for that next answer.

## What I measured

The test ran on one phone, built around a Snapdragon 8 Elite, the chip set inside many recent high-end Android phones. The AI ran on the phone's AI chip, the part of that chip set built for running AI models.

I tried two AI models you can download and run on a phone: Qwen3.5 0.8B and Qwen3.5 4B. A model is made of numbers it learned, and the names say how many: 0.8 billion for the small one, 4 billion for the larger one.

For each model I timed how long the next answer took to start, in three cases:

- no title at all,
- a title that had already been written,
- a message sent 0.3 seconds after the model had started writing a title.

I did this once with a short question and once with a long one. The times are in milliseconds, thousandths of a second.

- **After a finished title,** the next answer started at almost the same moment as with no title: at most 13 milliseconds sooner, and at most 71 milliseconds later. You would not notice that.
- **While a title was being written,** the answer started later. The biggest delay was for the 4 billion model after a long question: 2,280 milliseconds (about 2.3 seconds), against 917 milliseconds (about 0.9 seconds) with no title.

```sketch
kind: bars
alt: After a long question, the larger model's next answer started in 917 milliseconds with no title, 988 after a finished title, and 2,280 when the message was sent during a title.
caption: Time to the first words of the next answer, 4 billion model, long question, one run each.
unit: ms
bars:
  - { label: No title, value: 917, tone: soft }
  - { label: After a finished title, value: 988, tone: soft }
  - { label: During a title, value: 2280, tone: warm }
```

In that case the title on its own took 3,150 milliseconds (about 3.2 seconds) to write. Your message does not wait that long: sending it makes the app give up on the title. But the model works on one thing at a time, so your answer can only start once the model has let go of the title. That is the extra wait.

## What I decided

I accepted up to 1.5 seconds of extra waiting when a message arrives while a title is being written. The worst I measured was 1.36 seconds, on the 4 billion model. The app does not check or cap this number. It is simply the most I judged acceptable.

Small models also write poor titles. Each model wrote eight titles in the test: two in the timed chats, and six for short everyday questions, such as what to pack for a weekend in the mountains, why a piece of code in Kotlin (a programming language) gives an error, and a plain "hi". Judged by reading them, about three of the 0.8 billion model's eight were useful. The rest copied the question or the answer, or were wrong: for the Kotlin question it wrote "Kotlin requires null types". The 4 billion model wrote about six useful ones of eight. Those counts are my judgement from reading the titles, not a score.

So the app never asks a model with under 1 billion numbers for a title. The chat keeps the first words you typed as its name instead. Only those two sizes were measured, so where the line falls between them is a judgement.

## What this does not show

Each case ran once, so I do not know how much the numbers vary from run to run. I tried only one moment to send the message, 0.3 seconds in, and only one phone. I did not test longer chats than one long question and its answer, such as a chat holding a whole document, or other models, or the phone's graphics chip or main processor. And the 4 billion model I tested is a slightly different download from the one the app offers, so its titles may differ.

The full records are [the measurement](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f206) and [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d220).
