---
title: Files the AI needs were missing from my kit, then had to be copied out of the app before it would run
description: Llama Bro is a kit developers use to put an AI model inside their own Android app. Its first version left out seven files the AI needs to run. Once they were in, every app using the kit would have had to copy the files out onto the phone's storage first. How I fixed both, and why the files now carry the kit's own name.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [Android, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f25
  - docs/research/findings.md#f29
  - docs/research/findings.md#f61
  - docs/research/findings.md#f62
  - docs/research/findings.md#f76
  - docs/research/findings.md#f79
  - docs/decisions.md#d38
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for running an AI model on an Android phone itself, with nothing sent over the internet. Anyone can install the demo app. The kit lets another developer put the same thing inside their own app with a few lines of code (in Kotlin, the language most Android apps are written in). This post is about how the kit is packed: making sure the files that do the actual work end up inside an app that uses the kit, and can be found there.

It sounds dull, but it decides whether the kit works for anyone else. My first version had two problems. Seven of the files were not in the package at all. Once they were, every file had to be copied out of the app onto the phone's storage before it could be found, and every app using the kit would have had to switch on a special setting to allow that. Both are fixed, and the setting is gone.

## The short version

- The part that runs the AI is many separate files. My first version of the kit left out seven of them: the ones that let it run on the phone's main processor. Without them, it had no way to run there.
- Once they were in, the app had to copy the files out of itself onto the phone's storage before they could be found. Every app using the kit would have needed a special setting for that.
- Android can open these files straight from inside the installed app, if you ask for each one by its name. The kit now does that, so the copying and the setting are both gone.
- I also renamed every file to start with "llamabro", so an app that already carries its own copy of the same files does not get the two mixed up.

## The part that does the work is not one file

Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. In this post I call it the engine. On Android it comes as ready-made program files whose names end in `.so`, kept apart from the rest of the app's code. Engineers call them native libraries.

There are a lot of them. Each main part of the engine is its own file. And the part that runs the model on the phone's main processor, the CPU, comes in seven versions, because main processors differ from phone to phone and each version is made for a different kind. When the engine starts, it asks each version how well it suits the phone it is on, and uses the best one.

## Problem one: seven files were not there

Android's build tool is the program that turns a developer's code into the finished package. It puts into the kit only the files it was told to make, plus the files those cannot start without. The seven versions are not in that second group. Nothing is wired to them in advance: the engine goes looking for them only once it is running. So the build tool saw no reason to include them, and they were missing from the first package.

The fix was to name all seven in the kit's build settings. That one is simple, and it still holds. The exact setting is in the details below.

## Problem two: every file had to be copied out

With the seven files in, the engine still could not find them. The reason was how it looks. It opens a folder on the phone's storage, reads what is in it, and picks from the versions it finds there.

Android, by default, does not copy an app's files of this kind out onto storage. It leaves them inside the installed app. So the folder the engine looked in was empty, and it found no version to run on.

There is a setting that makes Android copy them all out instead. I switched it on for the kit's own tests, and the AI started and chatted. But I wrote down that any app using the kit would need the same setting, or its AI would not run. A requirement like that is easy to miss, and what a developer who missed it would see is an AI that will not start.

For scale: the engine's files in the kit came to 21.6 MB (megabytes, the unit app sizes are shown in) at that point, and with that setting all of it is copied out onto the phone's storage.

I noted the way out as a question to settle before the kit was released. Android can open one of these files by name, straight from inside the installed app. Could the engine ask for each version by name, instead of looking in a folder?

## The fix: ask for each file by name

It could. Looking in the folder is only one way the engine finds the versions. Underneath, when it loads one, it simply asks the phone's system to open a file with a given name, and Android can do that from inside the installed app.

So the kit now does the folder's job itself. It opens each of the seven versions by name, asks each one how well it suits this phone, and uses the best. That is the same rule the engine follows when it looks in a folder, written out by hand. I did not change llama.cpp at all to do it.

I checked it the plain way. The kit's test app and the sample app (a small example app for developers) now run with no copied-out folder at all. When one of them crashed, the report Android wrote showed the kit's own file running straight from inside the installed app. The setting is gone from the kit and from the sample, and an app using the kit needs nothing extra.

A phone has other chips that can run a model besides the main processor: a graphics chip and an AI chip. The engine's files for those are now opened by name in the same way. One file is different, and it is worth being clear about. The AI chip needs a helper file that a separate part of the phone's own software hands to it, and that part can only read the helper from an ordinary file on storage, not from inside an app. So that file is still shipped inside the app and copied out to a private folder, and it is checked every time the app starts so that a damaged copy is replaced. The copying is gone for the engine itself, not for everything.

```sketch
kind: flow
alt: The kit opens each version of the main-processor part by name from inside the installed app, asks each how well it suits this phone, and loads the best.
caption: How the part for the main processor is now found. No folder on the phone's storage is involved.
steps:
  - { label: Open each version by name, note: from inside the app }
  - { label: Ask each how well it suits }
  - { label: Load the best one, tone: warm }
```

## Why every file is now called llamabro-something

The second change was a rename. On Android, the kit's files are now called `libllamabro-llama.so`, `libllamabro-ggml-base.so`, and so on, each with the same `llamabro-` at the front.

The reason is that some other apps carry their own copy of llama.cpp. An app can contain only one file with a given name. Two with the same name either stop the app from being put together, with a duplicate-file error, or make the app use the wrong one when it runs. With its own name at the front, the kit's files cannot clash with anyone else's.

A couple of helper files that come with Android's own tools for developers, rather than from llama.cpp, keep their ordinary names. At the time there were two. One of them let the engine split its work across the processor's cores, the parts of the chip that can work at the same time. Soon after, I took that one out of the kit. The original llama.cpp's own build settings for these phones leave it out too, and in six test runs on the phone's main processor the typical speed was the same with it or without it. The engine now splits the work itself.

When the kit is built to run on a computer instead of a phone, the files keep their original names. One of my tests sends the same requests to the original llama.cpp, running as its own ready-made program on a computer, and to my kit, and checks that the answers match. That program looks for its versions by their original names, so they stay. After the change, 20 of 20 test requests still gave identical answers.

## A smaller cleanup in the same change

Each of these files carries a public list of its functions: the named pieces of code that other code is allowed to call. My kit's main file listed 1,140 more of them than it should, coming from a part of llama.cpp built into it. Nothing outside was meant to call them. I added a rule so the file lists only the kit's own functions and the one Android calls when it first opens the file, and the file got smaller. An automatic check on the kit's package now makes sure the names and the list stay right.

That rule turned out to be a little too strict. When one of the engine's files hits a problem, it can raise an error that another file is meant to recognise and turn into a proper answer. The rule also hid the labels that let it recognise those errors, so on the phone some requests got a general error back instead of the answer the original llama.cpp gives. I later added those labels back to the list. No code changed.

## What changed in size

I have no size measured just after this change. By 2026-11-07 the engine's files in the kit came to 20.5 MB, 1.1 MB less than before, mostly from dropping the helper file that split the work across the cores.

## The details, for engineers

The story above is complete without this section.

**Missing backends.** AGP packages only the CMake targets it is told to build, and what they link. The ggml CPU backends are loaded at runtime (`GGML_BACKEND_DL`), not linked, so they were missing from the AAR until the seven `ggml-cpu-android_*` targets were listed in `externalNativeBuild.cmake.targets`.

**Extraction.** ggml found the backends by listing `backend_dir` (`nativeLibraryDir`), which is empty when AGP stores `.so` files uncompressed inside the APK, the default. The first build set this, which covered the library's own test APK, and an app using the SDK would have needed it too:

```kotlin
packaging.jniLibs.useLegacyPackaging = true
```

The scan is `ggml_backend_load_all_from_path` in `ggml/src/ggml-backend-reg.cpp`. It is part of `ggml_backend_load_best`, not of `ggml_backend_load(path)`, which is a plain `dlopen`.

**The fix.** Android can `dlopen` a library by name straight from an uncompressed APK. The bridge (`load_cpu_backend` in `bridge/src/runtime.cpp`) opens each CPU variant by file name, calls its `ggml_backend_score`, and loads the best: a port of `ggml_backend_load_best`. CMake passes the file names in. No patch to llama.cpp. `useLegacyPackaging` is gone from the library and from the sample. The optional GPU and NPU backends are loaded by name too: `lb_runtime_init` calls `ggml_backend_load` on each file from the runtime config, before `llama_backend_init`, so the directory scan never runs.

**Names.** Android builds set `OUTPUT_NAME` so the libraries are `libllamabro-llama.so`, `libllamabro-ggml-base.so` and `libllamabro-ggml-cpu-android_*.so`. An app that also ships another llama.cpp build then gets neither a duplicate-file error nor the wrong library. Host builds keep upstream's names, because the contract test's `llama-server` scans for `libggml-cpu-*`. `libc++_shared.so` and `libomp.so` kept their standard names: `libggml-base` and every CPU variant used OpenMP, and linking it statically would have put several OpenMP runtimes in one process. Later `GGML_OPENMP` was turned off, as in upstream's Snapdragon preset, and `libomp.so` (0.97 MB) left the AAR (in six rounds on the CPU the median speed was the same either way); `check-aar.sh` fails if it returns.

**Exports.** A linker version script makes `libllamabro.so` export only `lb_*` and `JNI_OnLoad`. It had exported 1,140 more symbols, from the statically linked server-context. It shrank from 1,596,824 to 1,375,960 bytes. `check-aar.sh` now tests the names and the exports. Later the script also exported type info (`_ZTI*`, `_ZTS*`): with it hidden, Android's libc++abi, which matches a `catch` by type info address, missed `common_json_error` thrown in `libllama-common.so`, so a named `tool_choice` and malformed JSON got a 500 instead of upstream's answer.

**Sizes before the change (release AAR, stripped).** `libllamabro.so` 1,596,824 bytes. All native libraries 21,641,712 bytes: the 7 CPU variants at 0.93-0.99 MB each, `libllama-common` 4.58 MB, `libllama` 3.84 MB, `libmtmd` 1.62 MB, `libc++_shared` 1.37 MB, `libomp` 0.97 MB, `libggml-base` 0.77 MB. Every `.so` has 16 KB LOAD alignment. On 2026-11-07, after `libomp.so` was dropped, the core AAR held 20.52 MB of native code.

**Evidence.** `check-aar.sh` failed (unprefixed libraries, 1,140 exports) and then passed. `NativeBridgeDeviceTest` failed without `backend_dir`, because no CPU backend loaded, and then passed 3 of 3. The contract test gave 20 of 20 identical answers after the change.

**The Hexagon NPU skeleton** is different: the DSP loader reads it from a file through `ADSP_LIBRARY_PATH`, which is why an earlier prototype extracted all its libraries. `llamabro-hexagon` ships the skeletons as assets; its installer copies them to `noBackupFilesDir/llamabro/htp/<set>/`, checks each against its SHA-256, and re-hashes them on every start.

The records are [the packaging finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f25) (the first build, now partly superseded) and [the finding that replaced its extraction requirement](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f29). The project is at [github.com/whyisitworking/llama-bro](https://github.com/whyisitworking/llama-bro).
