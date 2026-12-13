---
title: The smallest AI chat on my phone has room for only four or five minutes of voice messages
description: When you send an AI model a voice message, it takes up room in the chat, just as typed words do. How much room a minute of speech took on my phone, what that means for a chat of the smallest size, and what a few voice notes cost in waiting.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [voice, memory, Llama Bro]
sources:
  - docs/research/findings.md#f152
  - docs/research/findings.md#f153
  - docs/decisions.md#d33
  - docs/decisions.md#d76
  - sdk/llamabro/src/main/kotlin/com/suhel/llamabro/ModelConfig.kt
  - sdk/acceptance/backends/src/androidTest/kotlin/com/suhel/llamabro/sample/AudioDeviceTest.kt
derived:
  - { value: "325", from: "4096 / 12.6" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and a kit other apps can use, for running AI models on an Android phone itself, with nothing sent over the internet. You can chat with a model by typing, and you can also send it voice messages: you record a clip and the model listens to it. This post is about what a voice message costs, and the cost is not mainly seconds of waiting. It is room.

## Why a chat has a limit

A model can only hold so much of a conversation at once. That room is counted in small pieces, roughly a word or part of one, called tokens. When a chat is full, the oldest parts have to go. Everything you add uses some of it: what you type, what the model writes back, and a voice message too.

How much room a chat gets is decided when the model is started up on the phone. By default, Llama Bro gives it as much as the phone's free memory allows, up to 16,384 pieces, and never less than 4,096. So 4,096 is the smallest chat it will make, and the one a phone short on memory ends up with.

## What a minute of speech costs

The model I used is LFM3-Omni-2B, a small AI model that can listen to sound as well as read text. I ran it on the phone's AI chip, the part of the phone built for this kind of work, and sent it a clip of 30.47 seconds of speech. The voice in the clip was not a person: I made it on my computer, a Mac, with the Mac's built-in speech feature, which reads text aloud. The clip took up 383 pieces of the chat. That is 12.6 pieces for every second of speech.

| Voice message | Room it takes |
| --- | --: |
| 30.47-second clip | 383 pieces |
| 2 minutes | about 1,500 pieces |

The sample app that comes with Llama Bro stops a voice message at 2 minutes, which is about 1,500 pieces.

In a chat of the smallest size, 4,096 pieces, that rate leaves room for about 325 seconds of audio, a little under five and a half minutes, if nothing else were in the chat. The chat also has to hold your typed messages and the model's answers, so in practice it is roughly four to five minutes of voice. A chat with four times the room holds four times as much.

This is one model on one phone, measured with one clip. I have not checked it against real voices, other languages or other models.

## What it did to the waiting

The model heard the clip well. It wrote down everything said in the clip, word for word, in 3.4 seconds. When I asked it about the clip, its summary was correct, and the first word of that summary appeared 0.6 seconds after I asked.

The waiting that did change was for the messages after it. I have an automatic test that runs on the phone and sends messages to the model. It put three voice notes of 30 seconds each into a chat, then sent a fourth message, typed text only. The answer to that fourth message started after 790 to 824 milliseconds (thousandths of a second), so a little under one second. In a chat with no voice notes, the same step took 113 to 176 milliseconds, about a tenth of a second or a little more.

Most of that extra wait, about 550 milliseconds, was the phone listening to the last voice note all over again. The open-source program that runs the model, called llama.cpp, normally keeps what it has already worked through in a chat, so a new message costs only the new part. With this model, a rule in that program made it throw away the most recent part of what it had kept, so each new message sent it back to the start of the last voice note. I changed that rule in Llama Bro's copy of the program. In a later run on the same phone, the answer to that fourth message started after 522 milliseconds instead of 824. That is written up in [why every new message made the phone listen to the last voice note again](/blog/why-every-new-message-made-the-phone-listen-to-the-last-voice-note-again/).

## The details, for engineers

The note above is complete without this section.

- **Model and test.** LFM3-Omni-2B (Q4_K_M, with its Q8_0 encoder for audio) on the phone's NPU, in the `AudioDeviceTest` acceptance test, using a clip made with macOS `say`. It gave the same transcript from a file and from a descriptor. The test itself loads the model with a fixed context of 8,192 tokens; the 383 is the prompt with the clip less the same prompt without it.
- **The arithmetic.** 383 tokens for 30.47 s is 12.6 tokens a second. The record's own figure for 2 minutes is about 1,500 tokens, and for a 4,096-token context roughly 4 to 5 minutes of audio. 4,096 is the floor of `ContextSize.Auto`, which otherwise picks the largest context up to 16,384 that fits in free memory.
- **The 790 to 824 ms** is the time to the first token of a text-only fourth turn, in a chat holding three 30 s voice notes. About 200 ms of it is base64 and JSON handling, about 30 ms is decoding the WAV files and tokenizing, and about 550 ms is the prompt cache stopping just before the last voice note, so that clip is encoded again and 525 tokens are processed again. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f152) has the breakdown, and [the cause](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f153) is a rule in how llama.cpp reuses its cache on this family of models. With patch 0004 the same turn's first token came after 522 ms.
