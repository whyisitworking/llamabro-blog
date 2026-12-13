---
title: Left to choose for itself, the software would have split one AI model across two chips
description: A phone has several chips that can run an AI model, and Llama Bro can use any of them. The program underneath would, by default, have shared one model between two of those chips without being asked. Why Llama Bro now always tells it which one chip to use.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [NPU, GPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f32
  - docs/research/findings.md#f35
  - docs/decisions.md#d24
  - docs/research/findings.md#f65
  - sdk/README.md#faster-chips
  - docs/research/findings.md#f61
  - docs/research/findings.md#f178
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It is two things: an app you can install and chat with, and a kit that other people's apps can build in to do the same.

A phone has three chips that can run an AI model. The main processor does everything. The graphics chip draws the screen and is good at doing many small sums at once. The phone's AI chip is built for running AI models, and on the phone I test on it is the fastest of the three. Llama Bro can use all of them, and which one it picks decides how quickly the model answers.

This post is about a choice I nearly left to someone else's software. I read its code and found that, on a phone where it could use two of those chips, it would have split one model in two and given each chip a share, without anyone asking. I also found that it goes looking for chips on its own, in places I had not told it to look. Both are why Llama Bro now always says which chip to use.

## The short version

- The program that actually runs the model looks for chips by itself and, unless told otherwise, uses every chip that calls itself a graphics chip.
- The phone's AI chip calls itself a graphics chip too. So in an app that carries support for both, it would have split one model between the AI chip and the real graphics chip.
- It can also pick up extra chip support from outside the app. In one of my tests that made Llama Bro see the main processor twice.
- So Llama Bro never leaves it to chance. It always names one chip, and the model runs there. If that chip does not work, it tries the next, and writes down why.

## Why this matters

A model is a very long list of numbers, arranged in layers. Running it means working through the layers one after another. Software can put the early layers on one chip and the later ones on another, which is useful when one chip has too little memory for the whole model.

Nobody chose that on purpose here. And the chips do not fail alike: the graphics chip, for one, [once answered every question with eights](/blog/the-phone-s-graphics-chip-answered-every-question-with-8888888/). A model shared between two chips could go wrong because of either one, and it would be hard to tell which.

So I wanted one model on one chip, chosen on purpose, and a record of why.

## What the program does when nobody says

The program in question is llama.cpp, a free, open-source program that does the work of running the model. Llama Bro is built on it, and most of its speed is llama.cpp's.

llama.cpp does not talk to every chip in the same way. For each kind of chip it needs a separate piece of code, called its support for that chip. An app adds the support for each chip it wants to use.

When llama.cpp starts a model and is not told where to run it, it asks each chip it has support for what kind of chip it is. Then it uses every one that answers "graphics chip".

The real graphics chip answers "graphics chip", of course. But so does the AI chip. It is not a graphics chip, yet its support reports it as one, and llama.cpp takes it at its word ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f32)).

So in an app that carries support for both chips, llama.cpp's default would have put some of the model on the AI chip and the rest on the graphics chip.

I should say how I know. I know it from reading llama.cpp's code, with the lines noted in the record. I did not watch a model split across the two on the phone.

## The search that finds chips by itself

The second thing I found is about how llama.cpp gets its chip support in the first place.

Left alone, it searches. When it starts and has no chip support yet, it looks in a couple of folders for support files. It also reads a setting on the computer or phone it runs on, outside the app, and loads whatever file that setting points to. So a file can end up in use without the app ever asking for it, and the app is no longer the one deciding which chips there are.

An early version of Llama Bro started llama.cpp before giving it the main processor's support. So the search always ran. In a test on my computer, not the phone, I pointed that setting at a support file, and Llama Bro then saw two main processors instead of one. The test failed until I changed the order ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f35)).

The fix was to give llama.cpp the main processor's support first. Once it has any support, the search does not run, and the only chips Llama Bro can see are the ones on its own list.

There was one more trap. llama.cpp has four switches, options you can turn on when starting it, that run the search every time, whatever support is already there. One of them is the very switch you would reach for to name a chip. Llama Bro used none of the four, but turning on that one would have brought the search back.

## What Llama Bro does instead

Llama Bro does not use that switch. When it starts a model, it hands llama.cpp a list of the chips to use, written out by name, and it always puts exactly one chip on that list. An empty list means the main processor only, never "every chip that calls itself a graphics chip" ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d24)).

An app that builds in the kit does not have to know any of this. Its developer adds the support for a chip to the app, and the kit finds it. By default it tries the AI chip first, then the graphics chip, then the main processor, and moves down the list if a chip will not start the model. Once the model is running, the app can ask which chip it is on and why the others were skipped.

```sketch
kind: flow
alt: Llama Bro tries the AI chip first, then the graphics chip, then the main chip, and starts the model on the first that works.
caption: The default order. One model, one chip.
steps:
  - { label: The AI chip, note: tried first, tone: warm }
  - { label: The graphics chip }
  - { label: The main chip }
```

The same care covers an extra part that some models have, which looks at pictures before the model answers. Left alone, llama.cpp puts that part on the first graphics chip it finds, which with support for both chips could be a different chip from the model's. Llama Bro puts it on the same chip as the model.

## Did it work?

I tried it on a OnePlus 13 phone, with support for both chips in one test app, and Qwen3.5 4B, one of the AI models you can download and run on a phone. Left to its default, Llama Bro picked the AI chip. The model was ready in 5.8 seconds. I then asked for a short reply, 16 pieces of words long (a model writes in small pieces, roughly a word or part of one). It was, letter for letter, the same as the reply I had got earlier by running the model myself on the same phone, outside the app ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f65)). When I asked for the graphics chip by name, the model ran there instead, and when I asked for the main processor, it ran there.

That is one phone and one model. It shows that naming the chip works. It does not show that each chip gives correct answers, and the graphics chip's trouble above is the reminder that it need not.

## What it does not fix

Naming the chip does not make it work. Llama Bro only moves down its list when a chip refuses to start the model. On a phone I have not tested, a chip that starts fine and then gives wrong answers would not be caught. [The kit's guide](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#faster-chips) says this, and tells developers to test on the phones they target, or to name the main processor on the ones they have not tested.

I also did not build a check I had planned, one that would skip a chip without enough memory to hold the model. None of the chips tells the app how much memory it has in a way I could trust.

## The details, for engineers

The story above is complete without this section.

- **Names used above.** "The kit" is the Llama Bro SDK, a Kotlin library; the app is its demo, comparable to LM Studio for a phone. A chip's "support" is a llama.cpp backend, shipped as a backend artifact. The graphics chip is the Adreno, reached through the OpenCL backend; the AI chip is reached through the Hexagon backend. The setting outside the app is the environment variable `GGML_BACKEND_PATH`, and the switch for naming a chip is `--device`. The extra part is the model's image encoder (`mmproj_use_gpu`, `mmproj_device`).
- **The default.** `llama_model_load` adds every device of type `GGML_BACKEND_DEVICE_TYPE_GPU` when no devices are given, deduplicated by `device_id`, and integrated GPUs from one backend only. The Hexagon backend (devices `HTP0` and on) and the OpenCL backend both report that type.
- **The scan.** `llama_backend_init()` calls `ggml_backend_load_all()` when no backend is registered. It looks in the executable's directory and the current directory for `libggml-<name>*.so`, and loads the library named by `GGML_BACKEND_PATH`. The host test `backend_path_env_ignored` was red with two CPU devices before the fix and is green after it.
- **The four handlers.** In `common/arg.cpp`, `--device`, `--override-tensor`, `--rpc` and `--list-devices` all run the scan every time. The SDK does not map any config key to them, and sets `common_params.devices` itself from `ggml_backend_dev_by_name`.
- **No device list is the CPU.** An empty or missing `devices` is `{nullptr}`, the same as `--device none`. The CPU and unknown names are rejected, as llama.cpp's `parse_device_list` rejects them. Setting `GGML_BACKEND_PATH` leaves `ggml_backend_reg_count()` at 1.
- **Order.** Backends load by name with `ggml_backend_load` after the CPU backend and before `llama_backend_init`. A backend that fails is recorded with ggml's own reason and does not stop the runtime.
- **Policy.** `DevicePolicy.Auto` is NPU, then GPU, then CPU. `Prefer` puts one device first, and `Only` is that device alone and throws `DeviceUnavailable` instead of falling back.
- **Where the model went.** `model.loadReport` gives the kind, device, backend and every attempt. `llama.backends()` lists what loaded.
- **A device's kind** comes from the backend that added it, because ggml's own type says `gpu` for `HTP0`.

```kotlin
llama.loadModel(ModelSource.file(path)) {
    devicePolicy = DevicePolicy.Only(DeviceKind.Gpu)   // or Prefer(…); Only throws DeviceUnavailable instead
}
```

The code and the tests are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
