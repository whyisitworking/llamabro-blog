---
title: Going back to a chat made the phone re-read half of it
description: In Llama Bro, my app that runs an AI model on your phone, I opened a second chat and then went back to the first. The phone read more than half of the first chat again before answering, though it had saved a copy of its place. Why that happens, and why I have not picked a fix yet.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [llama.cpp, memory, Llama Bro]
sources:
  - docs/research/findings.md#f5
  - research/p0/results/session1.md
  - research/p0/results/session2.md#also-found-why-switching-back-to-a-conversation-re-read-it-session-1-finding-3
  - research/p0/results/session2.md#checkpoints-and-ram-cache-trace-level-run-of-the-t7-conversation
  - docs/decisions.md#d17
  - docs/research/findings.md#f11
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. You can keep several chats going, the way you would in any chat app, and move between them.

While testing that, I found something that never shows up as an error. You have a chat, you open a second one, and then you go back to the first. The phone should pick up where the first chat stopped. Instead it read more than half of it again, even though it had a saved copy of its place in that chat. The only sign is a longer wait before the answer begins.

This post is about why, what it cost in my test, and what I can and cannot yet do about it.

## The short version

- A model reads the whole chat before it answers. To avoid doing that every time, the program keeps its reading so far and adds to it.
- Two of my test chats started with the same hidden instructions, the text an app sends the model before any chat begins. Because they looked alike, the program put the second chat into the same workspace, the place in memory where it keeps its reading of one chat.
- When I went back to the first chat, the program reused only the part the two chats had in common. It never looked at the saved copy it had made.
- The model reads text in small pieces of words. Of the 743 pieces of the first chat, 409 were read again and 334 were reused. That is more than half, read for nothing.
- On the phone, Llama Bro keeps only one workspace, so every switch between chats depends on that saved copy. The part of the app that handles chats has to be tested by switching between chats.

## How a model keeps its place

A model does not remember a chat the way you do. Each time you send a message, it reads the whole conversation so far, and only then writes its answer. Reading is not free. On a phone it takes real time, and the time grows with the length of the chat.

So the program that runs the model keeps its reading. If you add a message to the end of a chat, it does not start over. It takes up from where its reading stopped, and reads only the new message.

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. In the app, the part of llama.cpp I use is its server: a version of the program that is normally run on a computer and answers several people at once. The server keeps each chat's reading in an area of memory it calls a slot. I will say workspace. One workspace holds one chat at a time, so a computer serving four people would have four. The server also has a shelf, another area of memory, where it can put a saved copy of a chat that is not in a workspace right now. The program calls that shelf the RAM cache.

## What I saw

I ran this on a OnePlus 13 phone, with Qwen3.5 4B, one of the AI models you can download and run on a phone ("4B" means it is made of four billion numbers). It ran on the phone's AI chip, the part of the phone built for this kind of work. It was a test that compares the app's version of the server with the original llama.cpp server ([the record of that run](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p0/results/session1.md)). One of its steps went from chat A to chat B and back to chat A.

On the way back, the program read 409 of chat A's 743 pieces again. The pieces are called tokens: small chunks of text, roughly a word or part of one. It reused only 334.

```sketch
kind: stack
alt: Of the 743 pieces of chat A, 334 were reused and 409 were read again when I went back to it.
caption: Going back to chat A after one turn of chat B, on a OnePlus 13. This is the program's own counting.
unit: pieces
parts:
  - { label: Reused, value: 334, tone: soft }
  - { label: Read again, value: 409, tone: warm }
```

I did not time that step, so I cannot tell you how long the extra wait was. What I can say is that the reading grows with the length of the chat, and a chat you have had open all week is longer than mine.

## Why it happened

Both chats started with the same hidden text. An app sends the model some instructions before any chat begins, and a list of the actions it may ask the app to carry out, such as looking something up. Chat A and chat B had identical copies of both.

When a message arrives, the server has to choose a workspace for it. It chooses by how alike they are. It looks for the workspace whose contents are most like the new message, and if they are alike enough, it uses that one. It scores this from 0 to 1, where 1 means identical and 0.5 means half alike, or 50%. Anything above half counts as enough.

Chat B's message scored 0.957 against chat A's workspace, almost identical, because they shared those instructions. So B went into A's workspace. The server did what it was built to do: it saved A's contents to the shelf in memory first, and then let B take over the workspace. The chat itself was not lost.

Going back is where it went wrong. Now chat A's message arrives, and the server again looks for the closest workspace. B is in A's old workspace, and B and A still share those hidden instructions, so A's message is 79% alike. That is more than half, so the server uses that workspace and keeps only the part the two chats share. It never goes to the shelf, where A's whole saved copy is sitting.

So the saved copy was made and never used. The shared beginning was reused, and everything after it was read again.

```sketch
kind: flow
alt: The chats share their start, so the second takes the first's workspace and the first is saved. On the way back the workspace is a close enough match, so the saved copy is skipped.
caption: What the program did when I went from chat A to chat B and back.
steps:
  - { label: Chat B takes A's workspace, note: A is saved on the shelf }
  - { label: Back to A, note: B's workspace looks close enough }
  - { label: The saved copy is skipped, tone: warm }
```

## What I can change

The obvious reaction is that the program should check the shelf. But this is the behaviour of the original llama.cpp, the same in the app's version of the server and in the original one, so it was not something I broke ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f5)).

The server does have three settings that bear on which workspace a message goes to. The one easiest to picture sets how alike a message must be before the server reuses a workspace. All three are named in the section for engineers at the end. My project notes list them as the possible fixes. They do not say that I have tried any, or which is best.

There is also a phone-specific reason to leave things alone. A server for a computer has four workspaces by default. In [the post about its other defaults](/blog/settings-made-for-a-big-computer-would-have-filled-most-of-a-phone-s-memory/) I explain why Llama Bro has one: four workspaces, plus the large shelf and the many saved copies a computer server keeps for each workspace, would use most of a phone's memory. Each of Llama Bro's phone settings for these was measured on a real phone. Giving each chat its own workspace would mean undoing that choice ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d17)).

With one workspace, every switch between chats goes through the shelf: the next chat has to take over the workspace that holds the last one, so the last one is only safe if its saved copy is used when you come back. That saved copy is the step that was skipped here.

## What I took from it

The finding is a requirement for the part of the app that manages chats: it has to be tested by switching between chats, not only by going down one chat from start to end. A test that only continues one chat would never go near this.

What is still open is the fix itself. I know the cause and the three settings. My notes do not say which I will use. One phone, one model and one run is also all I have for the numbers above.

## The details, for engineers

Everything above is the whole story. This section is the exact record, for anyone who wants to check it or hit the same thing in their own app.

- **The test.** P0 session 1, 3 November 2026. A OnePlus 13 (Snapdragon 8 Elite, Android 16), llama.cpp b12052, Qwen3.5-4B at Q4_K_M, run on the NPU with `-dev HTP0 -ngl 99 -c 16384 -t 6 -tb 6`. It ran with upstream's defaults: 4 slots, unified KV cache.
- **The numbers.** Step `t7-a-back`: 743 prompt tokens, 409 processed, 334 cached, after one turn of conversation B.
- **The selection logic.** Upstream's `server-context.cpp`, lines 1850 to 1900. B shares A's system prompt and tools, so slot selection by prompt similarity chose A's slot for B, at a similarity of 0.957. The record says only "A kept under 50%", so A's state was saved to the RAM cache; it does not say which quantity was under 50%. On the way back, A matched the slot at 79%. That is over 50%, so the RAM cache was not consulted, and only the shared prefix was reused.
- **The levers.** `id_slot` (per request), `--slot-prompt-similarity` and `--cache-idle-slots`. None is chosen yet.
- **The phone defaults that make it the common case.** `n_parallel` is 1, `n_ctx_checkpoints` 8 and `cache_ram_mib` 1024. One checkpoint is 50.25 MiB for this model, and a 10-turn chat saved to the RAM cache took 1,080 MiB ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f11)).
- **What it feeds.** The chat layer, `Conversation`, has to be tested with a switch between chats. The in-app server and the original `llama-server` behaved the same here, so this is upstream's behaviour.
- **Not measured.** The wait this adds on a phone, and any value of the three levers.

The project, the demo app and the SDK are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
