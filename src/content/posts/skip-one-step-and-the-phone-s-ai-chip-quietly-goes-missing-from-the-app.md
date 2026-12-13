---
title: Skip one step and the phone's AI chip quietly goes missing from the app
description: Llama Bro can run an AI model on the phone's AI chip. Making that part of the app needs a large bundle of tools from Qualcomm and one extra step that is easy to miss. Miss it and the app has no way to use the AI chip, and no error tells you so.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [NPU, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f18
  - docs/research/findings.md#f34
  - docs/research/findings.md#f62
  - docs/research/history.md#p0-the-spike
  - CONTRIBUTING.md#setup
  - sdk/README.md#faster-chips
  - sdk/native/scripts/build-backends.sh
  - research/p0/scripts/build-android.sh
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It is my app and the kit other apps can use to do the same. A phone has three chips that can run a model: its main processor, its graphics chip and a chip built for AI work. Llama Bro can use the AI chip, and a developer adds that to their app with one line of code. This post is about making that part of the app yourself, which is harder than that one line suggests. Whether an ordinary app is allowed to use the AI chip at all is a separate story, told in [Can an ordinary app use the AI chip in a phone?](/blog/can-an-ordinary-app-use-the-ai-chip-in-a-phone/)

The trouble is a quiet one. Leave out one step and nothing goes wrong that you can see. The part is still made, and it simply has no way to use the AI chip.

## The short version

- The part that talks to the phone's AI chip can only be made with a large bundle of tools from Qualcomm, the company that makes the chip.
- One of the pieces it needs is only made if you ask for it by name. Forget, and the AI chip is silently left out.
- I once thought Qualcomm's tools were out of step with the ones my app is made with. I had read an out-of-date note. They already matched.
- I now make the AI chip's part with one script, a short list of commands that runs by itself, so the easy-to-miss step cannot be missed.

## What the part is

Llama Bro is built on llama.cpp, the free, open-source program that does the work of running the model. Llama.cpp already knows how to use the AI chip that Qualcomm puts in many Android phones. My work is getting that into an app and fixing what breaks on the way.

To use the AI chip, the app needs two pieces of code that work together. I will call them the go-between and the helper. The go-between runs on the phone's main processor, like the rest of the app. It hands work to the AI chip and collects the answer. The helper is a small program that runs on the AI chip itself.

The AI chip is not the same in every phone. Qualcomm has made several kinds of it over the years, and each kind needs its own copy of the helper. I make copies for five kinds. The only phone I have tested on is a OnePlus 13, which has one of those five ([Llama Bro's guide](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#faster-chips)).

## The first surprise: a whole computer's worth of tools

Both pieces need tools from Qualcomm, and the place they are found is an image: a whole computer's worth of software packed into one download, so that everyone who uses it has exactly the same tools. A free program called Docker opens the image and runs it, sealed off from the rest of your own computer. Qualcomm's image is about 10 GB (gigabytes, the unit a phone's storage is sold in), downloaded the first time you use it ([the project's setup notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/CONTRIBUTING.md#setup)).

This is the part of the project that asks the most of a newcomer. The rest of Llama Bro is made with the usual tools for Android apps. The AI chip's part, and the graphics chip's, need Docker running as well.

## The second surprise: the missing piece does not fail

Llama.cpp comes with a ready-made set of instructions for making it for Qualcomm phones. They make the code for the main processor, the code for the graphics chip and the go-between for the AI chip. They are the instructions I used, and they worked.

What they do not make is the helper. It is only made if you ask for it by name. My record says it plainly: without it, the AI chip "silently isn't available" ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f18)).

So forgetting does not give you a crash or a red message. It gives you one chip fewer than you thought you had.

I never tried the finished app with the helper missing, so this is what its guide says would happen, not something I watched. When a model starts, Llama Bro tries the AI chip first, then the graphics chip, then the main processor, and moves on from any chip that does not work. So the model would still start and answer. The only sign would be that answers came more slowly, because they came from another chip. Llama Bro can show a developer a short report of which chip a model ended up on and why the others were skipped ([Llama Bro's guide](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#faster-chips)). If you make the AI chip's part yourself, that report is the first place I would look.

## The third surprise: a mismatch that was not there

The AI chip's part and the rest of the app are made with a set of tools from Google, and both have to be made with the same version of it. A note I read said Qualcomm's image came with an older version than my app uses, so I planned to add the newer one to the image.

I did not have to. When I came to make the part for real, the image already had the same version as my app. The note was out of date, and I corrected my record ([the correction](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f62)). What I kept from this is a check: my script now confirms the version before it starts, and stops with a message if it is wrong.

## What I do now

I make the AI chip's part with one script, inside Qualcomm's image. It makes the go-between and all five copies of the helper together, and nothing else. The helper is no longer a step to remember, because making it is the script's whole job.

The result is small. Everything an app adds to get the AI chip comes as one package of 2.97 MB (megabytes; a thousand of them make a gigabyte), a tiny fraction of the 10 GB of tools it took to make it. A developer adds that one package to their app. A check run on the phone itself then confirms that the app can see the AI chip and that the five copies of the helper are in place.

What is still open is how far this goes. One phone works, the OnePlus 13. The helpers for the other four kinds of AI chip are made and shipped, but not tried on a phone. Moving on to the next chip only helps when a chip fails to start the model. It does not help when a chip gives wrong answers or crashes the app, and that could happen on a phone I have not tried. So an app meant for one of those phones should test it first, or choose a chip on purpose.

## The details, for engineers

The story above is complete without this section.

- **Terms used above:** CPU, GPU and NPU are the main processor, graphics chip and AI chip; the AI chip is Qualcomm's Hexagon NPU in Snapdragon phones. The go-between is `libggml-hexagon.so`; the helper is the skeleton. The bundle of tools is the Hexagon SDK; my notes say the tools "exist only in the Linux image" ([F34](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f34)). Google's tools are the NDK: my first note said the image had NDK r28b against my app's NDK 29. The ready-made instructions are the CMake preset below.
- **Image:** `ghcr.io/snapdragon-toolchain/arm64-android:v0.8`, run with `--platform linux/amd64`. It is built for x86-64 Linux; on an Apple Silicon Mac it runs under emulation, and the setup notes warn that the first run takes a while.
- **Chip generations:** the skeletons are built for v73, v75, v79, v81 and v85. The OnePlus 13's is v79. NDK r28b is older than NDK 29.
- **Preset:** `arm64-android-snapdragon-release`, from b12052's `docs/backend/snapdragon/CMakeUserPresets.json`. It builds the CPU, Hexagon and OpenCL backends.
- **Flags:** `-DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_UI=OFF -DLLAMA_SUBPROCESS=OFF`.
- **The skeleton target:** `htp-v79`, and its siblings for other chips, is not part of the default build. My first spike's build script lists `htp-v79` explicitly, in the `targets` it passes to `cmake --build`.
- **Why the image:** `libggml-hexagon.so` runs the SDK's `qaic` at build time, through `build_idl(htp/htp_iface.idl)`, to generate `htp_iface_stub.c`, which includes `${HEXAGON_SDK_ROOT}/incs`. The skeletons `libggml-htp-v73/v75/v79/v81/v85.so` are `ExternalProject`s built with the Hexagon toolchain.
- **The NDK:** the image's is 29.0.14206865, the SDK's own, so no NDK download is needed. All ARM libraries in one process share one `libc++_shared.so`, which is why it must match. My first note had it as r28b, from upstream's `docs/backend/snapdragon/README.md`; a later record corrected that. The build script checks `Pkg.Revision` against `sdk/native/ndk.version` and exits if they differ.
- **One more flag:** the Hexagon SDK's CMake needs `PREBUILT_LIB_DIR=android_aarch64`, which upstream's preset sets. Without it, configuration fails in `hexagon_fun.cmake:99`.
- **Shipped build:** `sdk/native/scripts/build-backends.sh` runs the SDK's `sdk/native/CMakeLists.txt` with `-DLB_BACKENDS=hexagon` in the image, with the Android settings AGP uses: API 29, `c++_shared`, Release. Output: `libllamabro-ggml-hexagon.so` (4.56 MB) and `htp-v73/v75/v79/v81/v85`, 0.90 to 0.94 MB each and 4.6 MB for the five, in a 2.97 MB AAR.
- **Fallback:** `DevicePolicy.Auto` tries NPU, GPU, CPU in that order, per `sdk/README.md`. `model.loadReport` says which device a model loaded on and why the others were skipped. I have not observed it after a build that lacks the skeletons.
- **Unsigned skeletons:** the skeletons are unsigned; whether a phone lets an app load them is covered in [the post on the AI chip from an ordinary app](/blog/can-an-ordinary-app-use-the-ai-chip-in-a-phone/).

The project is on [GitHub](https://github.com/whyisitworking/llama-bro).
