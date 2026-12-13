---
title: A phone that answers 0.3 seconds after you stop talking
description: The measured timings of one spoken conversation with an AI model on a phone, with nothing sent over the internet. How long until it speaks, how fast it talks, how quickly it goes quiet when told to stop, and how much memory it takes.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [voice, NPU, benchmarking]
sources:
  - docs/research/findings.md#f170
  - docs/research/findings.md#f166
  - docs/research/findings.md#f178
  - research/voice/phone-turns.py
  - docs/decisions.md#d95
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for running AI models on an Android phone itself, with nothing sent over the internet. One thing it can do is hold a spoken conversation: you talk, and the phone answers out loud. Here are the timings of one such conversation on a OnePlus 13, using the phone's AI chip, the part of the phone built for running AI models. They are the numbers that decide whether talking to it feels like a conversation.

## The short version

- The phone starts answering out loud about a third of a second after you stop talking.
- It makes its speech faster than you can listen to it, so the voice does not stall.
- Tell it to stop, and it goes quiet in under a tenth of a second.
- It takes about 1.8 GB of the phone's memory.
- Showing your own words on screen as text makes the answer start later.

## The test

I played the phone a question lasting 5.3 seconds, spoken by the Mac's built-in voice: "Can you tell me a short story about a lighthouse keeper who finds a message in a bottle?" When the question ended, I told the phone so, the way letting go of a hold-to-talk button would. Then I timed what came back. The AI doing the listening and talking is LFM3-Omni-2B, one of the AI models you can download and run on a phone, and one that can both listen and speak. This is one phone and one question, repeated a few times.

## How long until it speaks

I sent the question at the pace a person talks, the way a microphone would. The phone listens while you are still speaking, so when you stop it has already taken the question in. The first words of its answer appear as text 0.13 to 0.15 seconds after you stop, and the first bit of its spoken answer is ready 0.29 to 0.31 seconds after you stop. Playing it through a speaker would add a little more time, which I did not measure.

If the phone hears nothing until you stop, and gets the whole question at once, the first sound takes 1.5 to 1.6 seconds instead, because it has to take in all 5.3 seconds of question before answering. A real conversation is like the first case.

One other test of mine on the same phone, asking one question once, gave 0.38 seconds. So the honest figure is a third of a second or a little more.

## How fast it talks

The answer was 20.3 seconds of speech, and the phone took 12.2 to 12.4 seconds to make it. That is 1.64 to 1.66 times faster than real time: the phone makes the speech faster than you can listen to it, so the voice stays ahead of you and does not stall.

## How fast it stops

I told the phone to stop 2 seconds into an answer. The voice went quiet 79 to 84 milliseconds later (a millisecond is a thousandth of a second), well under a tenth of a second.

## Memory

Before, the phone had 5.7 GB of memory free (gigabytes, the unit a phone's memory and storage are sold in). With the model ready to use and one answer made, it had 3.9 GB free. So it takes about 1.8 GB.

## Showing the words you said

An app may want to put your own words on screen as text, the way a video shows captions. The same model can do that, but the app has to be set up to do two jobs at once, which takes about 0.1 to 0.4 GB more memory, and it costs time:

- Turning your words into text first, then answering: the first sound of the answer comes 1.04 to 1.26 seconds after you stop, instead of about a third of a second.
- Doing both at the same time: your words appear as text 1.7 seconds after you stop, the first sound comes 0.59 to 0.63 seconds after you stop, and the speech is made a little more slowly, at 1.49 to 1.51 times real time.

## What I have not measured

Only this phone, this model and one question. The answer is a story, so the speed figure is for story-like speech. Other tests of mine on this phone made speech more slowly, down to 1.38 times real time, and I have not pinned down why.

## The details, for engineers

This is the whole run; the story above is complete without it. The run used `/v1/realtime` from llama.cpp, the open-source program Llama Bro is built on, with the NPU (`-dev HTP0 -ngl 99`, `GGML_HEXAGON_OPPOLL=1`, patches 0001-0008), LFM3-Omni-2B Q4_K_M with its Q8_0 projector, `-c 4096 -np 1` (`-c 8192 -np 2` for two slots), seed 42, thermal status at most 1 at each start, driven over `adb forward`. "First audio" is the first `response.output_audio.delta` reaching the client, timed from `input_audio_buffer.commit`; the speed is seconds of audio over seconds from the commit to `response.done` (`research/voice/phone-turns.py`). The benchmark's record describes this run as timed to the end of speech, which the script does not bear out, so the cause of the gap to 1.38x is open. The benchmark's 0.38 s and 1.38x are from the README's one-round benchmark, in [its record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f178). The session is set up with a voice, a language and an instruction to answer, without which it does not answer properly. The decision to build voice on it is in [the decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d95), and the run is in [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f170).

More of the run. On its own, turning the 5.3-second question into text takes 0.59 to 0.61 seconds (1.7 seconds the first time). The server has a fixed number of slots set at start, each handling one job, and an open conversation holds its slot: with `-np 1`, a transcription request queued behind the open session and timed out after 20 seconds, so captions need `-np 2`. In the two-slot runs the plain turn's first audio was 0.32 s, the baseline for the 1.04 to 1.26 s figure. When a session is closed, the server takes 1.0 second to notice and free the slot, and a new session is up 10 ms after that. Nearly all of the 1.8 GB is memory mapped for the NPU rather than the process's own heap, and the memory readings drift by 0.3 GB from run to run. The other speed figures: an earlier run with the question sent in one go and the clock started at the response request gave 1.56 to 1.61x; the README's one-round benchmark gave 1.38x and 0.38 s.
