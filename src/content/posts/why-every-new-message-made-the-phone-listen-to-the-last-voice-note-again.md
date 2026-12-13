---
title: Why every new message made the phone listen to the last voice note again
description: In Llama Bro, every message typed after a voice note took longer to answer than it should, because the phone went back over the last voice note each time. Why it did that, the change to one rule that stopped it, and the time it saved.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [voice, llama.cpp, memory]
sources:
  - docs/research/findings.md#f153
  - docs/research/findings.md#f152
  - docs/decisions.md#d84
  - docs/decisions.md#d65
derived:
  - { value: "5", from: "552 / 115" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet: an app, and a kit other apps can use. You can chat with a model by typing, and you can also give it voice notes: you record a clip, and the model listens to it and answers.

Here is what went wrong. In a chat that already held a few voice notes, every new message you typed made the phone go back and listen to the last voice note again, even though nothing about it had changed. So you waited longer than you needed to before the answer began. On the phone, with three voice notes of 30 seconds each in the chat, I typed a fourth message and the first word of the answer appeared after 790 to 824 ms (milliseconds, thousandths of a second). In a chat with no voice notes, the answer started after 113 to 176 ms.

About 550 ms of that gap was this repeat listening ([my measurements](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f152)). This post is about why it happened, and the small change that stopped it.

## The short version

- A chat model does not remember a conversation the way you do. Each time you send a message, it reads the whole conversation again from the top.
- To avoid that, it keeps a saved copy of what it has already read, and only reads what is new.
- For one family of models, that saved copy was being thrown away just before the last message, so the model re-read the last message every time. When the last message was a voice note, it listened to the whole clip again.
- The cause was one rule that decides whether the saved copy is safe to use. For these models the rule was checking the wrong thing. I changed it.
- With the change, the model re-reads almost nothing. On the phone, the time spent reading the chat before answering dropped from 552 ms to 115 ms, about 5 times shorter.

## What the model does with a chat

When you send a message, the model is not given only the new message. It is given the whole chat so far, with the new message added at the end. It has to read all of it before it can start to answer. A model reads in small pieces, each roughly a word or part of one (engineers call them tokens). For a voice note, "reading" means listening: the sound is turned into the same kind of pieces. A 30 second voice note comes to 383 of them.

Reading a long chat from the top every time would be slow, and slower with each message. So the program that does the work of running the model keeps what it read last time. That program is llama.cpp, which is free and open source, and Llama Bro is built on it. If the chat so far is the same as before, it reuses the saved copy and skips straight to the new message.

That is the idea. In my test it did not work on one family of models.

## What I saw

I used LFM3-Omni-2B, one of the AI models you can download and run on a phone. It is small (the "2B" means it is made of about two billion numbers), it can listen and speak, and it is made by a company called Liquid AI. It ran on the phone's AI chip, the part of the phone built for this kind of work. The chat held three voice notes. Then I typed a fourth message, with no sound in it.

The chat was 1,532 pieces long. Of those, 1,007 were reused from the saved copy and 525 were read again. The 525 started at the last voice note: the clip and everything after it. The model listened to the clip a second time, which took 245 ms on its own, and then read the rest.

```sketch
kind: stack
alt: Of 1,532 pieces of the chat, 1,007 were reused from the saved copy and 525 were read again.
caption: The fourth message in a chat with three voice notes, before the fix. LFM3-Omni-2B on the phone's AI chip.
unit: pieces
parts:
  - { label: Reused, value: 1007, tone: soft }
  - { label: Read again, value: 525, tone: warm }
```

Reading 525 pieces again is not a disaster by itself. But it happened on every message, it grew with the length of the voice note, and my other test made it look worse. I also ran the same model on a Mac computer, in a chat of short typed messages. There the saved copy was thrown away right back to the start, so the model re-read the whole chat on every one of 12 turns. Only 1 piece was reused each time.

## Was it something about voice notes?

It was not only about sound. A long typed message behaved the same way: the model read the last message again on the next turn. Voice notes just made the repeat big, because one 30 second clip is hundreds of pieces.

## Why the saved copy was thrown away

The models in this family are built in an unusual way. A model is built as a stack of parts, one after another, that each work on what has been read. In most chat models, every part can look at the whole conversation so far. This family mixes three kinds of part. Some look at the whole conversation. Some only look at the last 256 pieces of it, and forget anything older. And some do not keep the words at all, only a running summary that is updated as each piece is read.

That mix matters because of a rule about saved copies. Besides the copy from the last turn, the program keeps a few older copies, made at points along the way, to fall back on. Before it reuses any of them, it checks it. For an ordinary model, the check is simple: the copy must stop before the new part of the chat begins. For a model with parts that only look at the last 256 pieces, the check is stricter: the copy must still hold roughly those last 256 pieces before the new part, because those parts of the model need them to carry on.

To run that stricter check, the rule asks the saved copy where its oldest kept piece is. On this family, the answer came from the running summary. A summary keeps no old pieces, so it always answers "at the very end of what was read". By that answer the copy held nothing from the last 256 pieces, so the check always said no. The newest copy was rejected, and the program fell back to an older one, made further back in the chat. After a long message, that older copy stops at, or just inside, the start of the last message. So the last message was read again.

The rejected copy was actually fine. It was an exact record of where the model had got to. Nothing needed throwing away.

## The fix

The fix is a small change to how llama.cpp makes that decision. I made it a patch in Llama Bro: a small change I make to llama.cpp's own code, on top of the original. The stricter check now applies only to models whose saved copy can be wound back to an earlier point in the chat. This family's running summary cannot be wound back, so for it a copy is accepted if it stops before the new part of the chat. That is the same simple check llama.cpp already uses for ordinary models.

With the change, the model reuses its saved copy from the previous turn, or at worst a copy that stops 4 pieces short of the end of the chat as it was sent last time.

I tried it first on a Mac's main processor, its general-purpose chip, not on the phone. In a chat of voice notes, the fourth message reused 1,206 of 1,237 pieces and read 31. The time LFM3-Omni-2B spent reading the chat fell from 1,815 ms to 149 ms.

Then I ran it on the phone. The fourth typed message after three voice notes now reused 1,508 of 1,532 pieces, up from 1,007. It read 24, not 525, and it did not listen to the last clip again. The time spent reading fell from 552 ms to 115 ms, and the first word came after 522 ms instead of 824 ms ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f153)).

```sketch
kind: bars
alt: On the phone, reading the chat before answering took 552 milliseconds before the fix and 115 milliseconds after.
caption: Time to read the chat before the fourth message, three voice notes of 30 s each. LFM3-Omni-2B on the phone's AI chip.
unit: ms
bars:
  - { label: Before the fix, value: 552 }
  - { label: After the fix, value: 115, tone: warm }
```

The order matters here. I found the cause and tested the fix on the Mac first. The phone numbers came later, from a single run on one phone. I have not repeated it, and I have not tried it on another phone.

## Do the answers change?

A saved copy that is reused wrongly can quietly change what a model says, so I checked. On a Mac's graphics chip, over 10 turns, the answers were word for word the same with the fix as when the model re-read everything, on two models in this family. A model chooses each next word by giving every possible word a score and taking the best. A tiny test model, on the Mac's main processor over 8 turns, gave its top choices almost exactly the same scores either way.

There is one caveat. Sometimes two words score almost the same. On the main processor, reusing a copy that includes the model's own earlier answer can then tip the choice to the other word. Original llama.cpp does the same, and so does another model family I tried. With the earlier answers held fixed, the output matched a run with no saving at all.

## What it costs

Keeping the saved copies costs memory. Before, falling back to an older copy erased the newer ones, so in my test only 5 were kept. With the change, up to 8 are kept for each chat. On LFM3-Omni-2B each is about 2.8 MiB, so the total went from 10.9 MiB to 22.4 MiB: about 11 MiB more. A MiB is a little over a megabyte. Phone memory is sold in gigabytes, and a gigabyte is about a thousand megabytes.

There was a ready-made alternative in llama.cpp: a setting that makes the forgetful parts of the model keep the whole chat, not only the last 256 pieces. It also removes the problem, but it costs 32.5 MiB, nearly three times as much.

## What is still open

Most of what remains of the wait is not the model. Inside Llama Bro, each request reaches the program that runs the model as a written message. Before the model hears a voice note, the recording is turned into plain text characters, packed into that message and unpacked at the other end. That packing is now the largest remaining cost, about 200 to 310 ms. A change that passes the recording across as it is would avoid it. I had chosen to look at the saved copy first and come back to that change afterwards, and these numbers make it worth more than I had measured ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d84)).

I wrote up the problem and the same fix for the people who look after llama.cpp, as a bug report and a proposed change to their code. They are drafted, not posted. Until llama.cpp changes the rule, I carry the patch.

Other models were unaffected, because their saved copy was never rejected this way: two older families from the same maker (LFM2 and LFM2.5), and Qwen3.5, Llama 3.2 and Gemma 3, models from other companies. They reused the same amount and gave the same answers with and without the fix.

## The details, for engineers

The story above is complete without this section. This is the exact mechanism and the numbers.

- **Models affected.** The LFM3 family, which has `sliding_window: 256`: LFM3-1.7B, LFM3-Omni-2B, LFM3-VL-2B and LFM3-Audio-2B. They mix full-attention, sliding-window and recurrent layers, which llama.cpp holds as `llama_memory_hybrid_iswa`.
- **The rule.** `llama-server` accepts the live slot state or a context checkpoint only if its `pos_min` lies `n_swa - 2` tokens before the end of the shared prefix (`server-context.cpp`, about line 4219, used at about 4271 and 4284, at `5676dfb`). On this memory `pos_min` is the recurrent position, which equals the end of the state (`llama-memory-hybrid-iswa.cpp`, line 178). So the live state is never reused, and neither is the checkpoint made 4 tokens before the previous prompt's end. The newest checkpoint at least 255 positions back is used instead.
- **Why the rejected state was valid.** The recurrent state is exact at its end. The window cells within `n_swa` of that end are kept, since a checkpoint saves the unmasked ones (`llama_kv_cache::state_write`). Full attention is cut after it.
- **Patch 0004.** It applies the window threshold only to memory that can be partly removed: `use_swa = n_swa > 0 && seq_rm_type == PART`. Otherwise the state must end before the first token to evaluate. This is the fix I tested on upstream master `ef3848f`. Passing `--swa-full` has the same effect.
- **Tests.** Native tests on tinyLFM3-Omni each fail at turn 2 without the patch, with 1 token cached: `hybrid_swa_cache_covers_last_message`, `_covers_last_voice_note`, `_covers_short_chat` and `_reuses_live_state`. A fifth, `hybrid_swa_cache_replies_equal_uncached`, checks that replies match an uncached run. The tiny model's output barely depends on its history, so that test catches only a broken state. The 2B and 1.7B comparisons are the stronger evidence.
- **Mac numbers.** Turn 4 of the voice-note chat cached 1,206 of 1,237 tokens and processed 31. LFM3-Omni-2B's turn-4 prompt time dropped from 1,815 ms to 149 ms on the CPU. Over 10 greedy turns on Metal, replies equalled an uncached run word for word, on LFM3-Omni-2B and LFM3-1.7B. On tinyLFM3-Omni (CPU) over 8 turns, top-5 logprobs were within 0.024 nat. On CPU, reusing a state that holds decoded reply tokens can flip near-ties; unpatched master, Gemma 3 and `--swa-full` do the same, and the fix equals `--swa-full` turn for turn.
- **Phone numbers.** LFM3-Omni-2B on the NPU, on the development branch, 2026-11-16, `AudioDeviceTest`. The fourth text turn after three voice notes reused 1,508 of 1,532 prompt tokens (1,007 before) and processed 24 (525 before). Prompt time 115 ms against 552 ms; first token 522 ms against 824 ms. The media path before the model runs (base64, JSON, audio decoding) took 395 ms in this run against 234 ms for the same steps in the earlier run. The phone was slower across every step, likely warm. Base64 and JSON are now the largest remaining cost, about 200 to 310 ms.
- **Before the fix, the breakdown.** About 550 ms was the cache stop, and about 200 ms was base64 and JSON: the bridge writing base64 (51 ms) and the body (26 ms), llama-server parsing it (39 ms) and decoding the base64 (81 ms). About 30 ms was decoding the WAV files and tokenising. Audio costs 12.6 tokens a second.
- **Memory.** Without the patch a fallback erased the newer checkpoints. With it, up to `--ctx-checkpoints` (8) survive per slot, so at most 8 times a checkpoint's size more: 8 checkpoints took 22.4 MiB against 5 at 10.9 MiB, about 2.8 MiB each, so about +11 MiB. This also applies to each RAM prompt cache entry, and a saved slot file grew from 23.9 MB to 36.0 MB. `--swa-full` grows LFM3-Omni-2B's window cache from 7.5 MiB to 40 MiB at 4,096 context, a cost of +32.5 MiB.
- **Unaffected.** Models with no window layers already use the first-token threshold: LFM2 and LFM2.5, Qwen3.5, Llama 3.2 and Gemma 3. `--ctx-checkpoints` (2, 8, 32) and `--checkpoint-min-step` change nothing. DeepSeek V4's compressed cache also cannot be partly removed, but it reports `n_swa` 0, so its threshold is unchanged.
- **Not measured.** I ran the phone test once, on one phone. My first guess at the cause, that LFM3's hybrid memory restores only at checkpoints, was never verified; the host test found the threshold instead.
- **Where the patch is described.** `sdk/native/patches/README.md`.
