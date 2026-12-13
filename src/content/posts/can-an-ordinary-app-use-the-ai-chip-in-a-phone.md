---
title: Can an ordinary app use the AI chip in a phone?
description: Phones carry a chip built for AI, but it is not clear a normal app is allowed to use it. I tested a plain app on a OnePlus 13. It ran a whole AI model on that chip and gave exactly the same answer as a test run from a computer.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f36
  - docs/research/findings.md#f19
  - docs/research/findings.md#f34
  - research/p2/htp-probe/README.md#result
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for running AI models on an Android phone itself, with nothing sent over the internet. Running a model is a great deal of arithmetic, and a phone has a few different chips that can do it. One of them was built for exactly this job. This post is about whether an ordinary app, the kind you install from a store, is allowed to use that chip.

It was a real risk. The phone could have said no, and then the chip built for AI would have been closed to anyone shipping an app. It did not say no. A plain app ran a whole AI model on that chip, and the answer it gave was identical, letter for letter, to the answer from a test run from a computer.

## The short version

- Phones have a chip made for AI work. I call it the AI chip.
- To use it, an app has to hand it a small helper program that runs on the chip itself. That helper has no stamp of approval the phone recognises, and a phone is free to refuse to run it for an app. I did not know whether mine would.
- On a OnePlus 13, it did not refuse. The app copies the helper into its own private folder, tells the phone where it is, and the AI chip starts it.
- The whole model then ran on the AI chip, and its answer matched, letter for letter, the answer from a test run from a computer.
- I tested one phone and one version of the chip. Another phone could still refuse.

## Why this was a question at all

A phone has three chips that can run an AI model. Its main processor, called the CPU, runs everything else on the phone too. Its graphics chip, the GPU, draws what you see on the screen. The AI chip, called the NPU, was built for AI work. Llama Bro is built on llama.cpp, the open-source program that runs the model: free, and anyone may read and change its code. A model on its own is a large file of numbers, and a program has to do the arithmetic that turns a question into an answer. llama.cpp can do that on all three chips.

The AI chip is the awkward one. It does not run ordinary app code. The app has to hand it a helper program written for the chip, and ask the phone's own software for the AI chip to start it. That software comes from Qualcomm, the company that makes this phone's chips.

The catch is the stamp of approval. Software of this kind can carry a signature, a digital stamp that shows the phone it has been approved. The helper that llama.cpp uses has none. I read llama.cpp's code and the files that build it, and it always asks for the helper to run without one. If a phone will not run unsigned helpers for apps, there is no way round it short of getting the helper signed ([the finding on what each part needs](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f34)).

Before this test, I had only seen it work from a computer connected to the phone. That is how developers try things out before they are in an app. They type commands into a text window on the computer, called a shell, and the phone carries them out with more powers than an app has. A model is built as a stack of layers, and every answer passes through each layer in turn. From the shell, all 34 layers of the model, 2.86 GB in all, ran on the AI chip ([the finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f19)). GB is gigabytes, the unit a phone's memory and storage are sold in.

An app has fewer powers than the shell, and lives in its own sealed folder. Whether the AI chip would accept an unsigned helper from there was the first thing I had to learn, because the whole plan for putting the chip to use inside an app depended on it. I had backup plans in case the answer was no.

## What I tried

I made a throwaway test app. It was never released. It has one job:

1. Copy the helper program out of the app's own files into a folder only that app can see.
2. Tell the phone to look for helpers in that folder, before anything else touches the model.
3. Start llama.cpp inside the app, and ask the model for a short reply.

The model was Qwen3.5 4B, one of the AI models you can download and run on a phone, in a compressed copy that takes less space. The 4B means it is made of about four billion numbers. The phone was a OnePlus 13, running Android 16 on a Qualcomm chip ([the test's write-up](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p2/htp-probe/README.md#result)).

I made two versions of the test app. One is a developer's version, which lets a connected computer look inside the app while it runs. The other is the version a user would install, with that switched off. The second matters more. A phone might trust a developer's version and refuse the real thing.

## What happened

It worked in both versions.

The phone keeps a running log of what it does, and it showed the helper being opened from the app's own folder. The AI chip then started the helper in a separate, walled-off space, set up for this app alone. The whole model, all 34 of its 34 layers, was on the AI chip. So was the model's running memory of the conversation, which it keeps while it writes an answer.

```sketch
kind: flow
alt: The app copies the helper into its private folder, tells the phone where it is, and the AI chip starts the helper and runs all 34 layers of the model.
steps:
  - { label: The app copies the helper, note: into its own private folder }
  - { label: The app tells the phone, note: where to look for the helper }
  - { label: The AI chip starts the helper, note: "unsigned, for this app only", tone: warm }
  - { label: All 34 of 34 layers run, note: on the AI chip }
```

Then I asked for a very short reply, 16 pieces of words long. A model reads and writes in pieces of words, each roughly a word or part of one. The reply was the same in three runs: from the computer, from the developer's version and from the user's version. It was identical to the letter. It was not a useful answer, only a short one, because the point was to prove the app does the same thing as the computer.

I also timed it, once each. Speed here is counted in pieces of words a second, and higher is faster. Writing the reply ran at 15.2 a second in the developer's version and 16.5 in the user's version, against 16.1 from the computer. Before it writes, the model reads the whole question, and that part is quicker: 42.5 and 43.4 a second, against 48.1 from the computer. These are single runs, so the small differences are not something to read much into. Reading was a little slower in the app. My notes do not say why.

```sketch
kind: bars
alt: Writing a reply ran at 16.5 pieces of words a second in the user's version of the app and 16.1 from the computer.
caption: Qwen3.5 4B on the OnePlus 13's AI chip. One run each.
unit: pieces a second
bars:
  - { label: From the computer, value: 16.1, tone: soft }
  - { label: In the user's version, value: 16.5, tone: warm }
```

None of the backup plans were needed.

## What this does not show

I tested one phone, with one version of the AI chip. Chip makers bring out new versions, and the helper has to be made separately for each one. I only tried the one in this phone. Another maker's phone could refuse an unsigned helper to an app, and I have no way to know until someone tries. If that happens, the plan is that the app says why it could not use the AI chip and carries on with the main processor. That is the design; this post does not test it.

Two lines in the log looked like errors, and are harmless. One is the phone looking for the helper in a smaller folder inside the helper's folder first, finding nothing, and then finding it in the folder itself. The other appears in the run from the computer as well.

The test also needed two small pieces of setup. Every app carries a list of what it needs from the phone, and the app had to say there that it uses the phone's own software for talking to the AI chip. And the model file had to be one the app was allowed to read. A file I copied across from a computer was not, until I changed its settings.

The decision that followed: Llama Bro carries the helpers inside the app, copies them out when the app starts, and tells the phone where they are before it opens the model. Whether your phone allows it is a question I can only answer for the one I have.

## The details, for engineers

Everything above is the whole story. This section is the exact setup.

- **Words used above.** The AI chip is the Hexagon NPU; the phone's software for talking to it is Qualcomm's FastRPC. "Pieces of words" are tokens, writing speed is decode and reading speed is prefill. The developer's and user's versions are the debug and release builds. The model's running memory is the key-value cache and recurrent state.

- **The phone.** OnePlus 13, Snapdragon SM8750, Hexagon HTP v79, Android 16.
- **The model.** Qwen3.5-4B-Q4_K_M, run with `-dev HTP0 -ngl 99 -c 4096 -np 1`. The model buffer on HTP0 was 2,856.64 MiB, with the key-value cache and the recurrent state on HTP0 as well.
- **What the app does.** It copies `libggml-htp-v79.so` from its assets to `noBackupFilesDir/llamabro/htp/`. Before any ggml call, it sets `ADSP_LIBRARY_PATH` and the `CDSP*_LIBRARY_PATH` variants to that directory.
- **What FastRPC does.** It opens the skeleton from there and starts an unsigned protection domain, `/vendor/dsp/cdsp/fastrpc_shell_unsigned_3`, for the app's own user. The log shows `debuggable=false` for the release run.
- **Why it was uncertain.** llama.cpp's backend leaves `GGML_HEXAGON_HTP_CERT` empty and always requests `DSPRPC_CONTROL_UNSIGNED_MODULE`.
- **How the app ran the server.** The probe called upstream's `llama_server(argc, argv)` from a small native library, so the original server ran inside the app's process.
- **Packaging.** `<uses-native-library>` for `libcdsprpc.so`, a vendor public library on this phone, and for `libOpenCL.so` when the process links ggml-opencl. A model file pushed by adb into the app's external directory needed `chmod 644`.
- **The reply.** The same in all three runs, a 16-token greedy reply. The release run's log is not kept.
- **The speeds, again.** Decode 15.2 and 16.5 t/s (debug, release) against 16.1 from the shell. Prefill 42.5 and 43.4 against 48.1. Single runs.
- **Harmless log lines.** FastRPC looks in `<dir>/cdsp/` first (error 0x2) before `<dir>/`. A `dspqueue` invoke error 0x80000414 also appears in the shell run.

The code that set this up is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro). For why a speed figure like this one is not the whole picture, see [the speed number everyone quotes](/blog/tokens-per-second-is-the-least-interesting-number/).
