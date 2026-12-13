---
title: Telling the AI where a voice note is saved, instead of handing it the whole recording, halved the wait
description: In a Llama Bro chat holding three voice notes, each new typed message waited 192 to 200 milliseconds, about a fifth of a second, before the answer could begin. Telling the program where the recordings were saved cut that to 93 or 94 milliseconds, and a cleverer fix gained nothing measurable.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [voice, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f157
  - docs/decisions.md#d87
  - docs/decisions.md#d84
  - research/ph/media-path/results-2026-11-17.md
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. You can chat with a model by typing, and you can also give it voice notes. This post is about a small wait in that chat, and the simple change that halved it.

## The wait

Inside the app, Llama Bro hands each message to llama.cpp, a free, open-source program that does the work of running the model. It runs on the phone too. Each time you add a message, the app sends llama.cpp the whole chat so far again, voice notes included.

I tested a chat holding three voice notes, 2.3 megabytes of sound in all (a megabyte is the unit a file's size is measured in). The model was running on the phone's AI chip, the one built for this kind of work. Then I typed one more message and timed how long it took for the model to read it and produce the first piece of its answer.

The app was sending the recordings as text. A recording is not text, so it has to be packed first. The packing is called base64: it writes a file's contents out as a long string of letters and digits, so a recording can travel inside a message made of text. Packed that way, the wait was 192 to 200 milliseconds (thousandths of a second), or about a fifth of a second.

## The change

Instead of packing each recording, the app told llama.cpp where the file is saved on the phone, and llama.cpp opened the file itself. The same wait was 93 to 94 milliseconds. That is about half, and about 100 milliseconds saved on every typed message in a chat with three voice notes.

It needed no change to llama.cpp. It already knows how to open a file it is pointed to.

## The cleverer fix that was not worth it

The app already holds each recording in its own memory. So I also tried a patch, a small change of my own to llama.cpp's code, that passes the recording straight across from there: no saved file to open, and no packing into text. It took 80 to 93 milliseconds.

I ran the whole test three times over, and the results moved a little from one time to the next. The patch was at most about 10 milliseconds better than the saved-file way, which is no more than that movement. I had decided before the test to keep the patch only if it clearly beat llama.cpp's own way, and it did not, so I dropped it.

```sketch
kind: bars
alt: A typed message after three voice notes waited 192 milliseconds with the recordings packed as text, 94 milliseconds when llama.cpp opened the saved files, and 93 milliseconds with my own patch.
caption: In each of the three times I ran the test, I timed the same message five times. These are the middle values from the second time, on the phone's AI chip.
unit: ms
bars:
  - { label: Packed as text, value: 192, tone: soft }
  - { label: Saved file, value: 94, tone: warm }
  - { label: My patch, value: 93, tone: soft }
```

## What did not change

Inside each of those waits, 40 milliseconds was the model itself reading the new message, the same in every case. One part of the rest did not change either.

llama.cpp keeps the work it did on the earlier part of the chat, so it does not have to do it all again for each new message. To make sure that earlier part has not changed, it opens each of the three recordings again on every turn, and that takes about 45 milliseconds. None of the three ways changes that. How that kept work goes wrong, and a bigger fix to it, is in [an earlier post](/blog/why-every-new-message-made-the-phone-listen-to-the-last-voice-note-again/).

All of the above is about typed messages sent after the voice notes. The very first time the chat is sent, the model has to listen to all three recordings, and that took 3.6 to 4.6 seconds whichever of the three ways was used.

I measured one phone, one model and three voice notes of between 22.9 and 26.7 seconds each. I did not measure chats with more or fewer voice notes, so the 100 milliseconds holds for this chat only.

The measurements are in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f157), and the change Llama Bro made is in [the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d87).

## The details, for engineers

The story above is complete without this section.

The model was LFM3-Omni-2B (Q4_K_M, with a Q8_0 audio encoder) on the NPU, driven through the C API. The three clips were made with macOS `say`, as 16 kHz mono WAV files of 26.7, 23.4 and 22.9 s. Each round sent the same body six times with one generated token: the first fills the prompt cache and the other five are the numbers above, as a median.

| Variant | Round 1 | Round 2 | Round 3 |
|---|---|---|---|
| base64 data URLs | 200 ms | 192 ms | 198 ms |
| `file://` with `--media-path` | 94 ms | 94 ms | 93 ms |
| raw buffer (research patch) | 85 ms | 93 ms | 80 ms |

The research build ran llama-server with `--media-path /`. The carried version does not, because a media root of `/` would let any request body name any readable file. It sets `media_dir` in the model config instead, and measured 189 and 191 ms with base64 against 92 and 91 ms linked (server prompt 40 ms in all). The SDK links a path attachment into its own media folder under a random name and sends `file://<name>`. Bytes and file descriptors still go as base64, and a link that cannot be made falls back to base64.
