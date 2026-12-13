---
title: Closing an AI model on Android gave back none of its memory
description: I closed an AI model inside an Android app and the app still held almost 3 GB of memory. It was not a leak. One extra line made the app hand the memory back, and it fell to 82 MiB.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [memory, Android, Llama Bro]
sources:
  - docs/research/findings.md#f49
  - docs/research/findings.md#f58
  - sdk/native/bridge/src/model.cpp
  - sdk/README.md#loading
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for running AI models on an Android phone itself, with nothing sent to the internet. An AI model is a large file the app reads into the phone's memory, and while it sits there ready to answer, it takes a lot of that memory. So an app that needs the memory for something else may close the model first. When I tried that, closing the model gave back almost none of it.

## What I saw

I started the model, closed it while it was in the middle of writing an answer, and looked at how much memory Android counted against the app. The figures are in MiB, a unit very close to a megabyte; about a thousand of them make a gigabyte, the unit a phone's memory is sold in. Before the model was started the app held 43 MiB. With the model ready it held 4,850 MiB. After I closed it, the app still held 2,976 MiB. I had written an automatic check that closes a model and confirms the memory comes back, and that check failed.

Almost all of what was left, 2,937 MiB, was memory the app had used for the model itself. It held two things. One was a copy of the model, rearranged when it was started so that the phone's main processor can read it faster. The other was the model's working memory for the chat so far, which it keeps so it does not have to reread the whole conversation before each new word. Together they came to about the size of the model.

## Why it was not a leak

Inside every Android app, a piece of Android's own code hands out memory when the app asks for some. It is called the memory allocator. When the app is done with memory, the allocator keeps it for the next time the app asks, instead of giving it back to the phone. So the memory was free as far as the app was concerned, but the phone still counted it as the app's.

A leak, memory lost by mistake, grows every time. This did not: I started and closed the model three times, and the figure stayed at about 2.9 GB, because each new start reused what the last one left behind. Nothing was lost. But an app that closes a model to make room for something else got none of that room.

## The fix

One extra line, run right after the model is closed, tells the allocator to give the memory it is keeping back to the phone. It works on Android 9 and newer. With it, the app held 82 MiB after closing the model, close to the 43 MiB it held before the model was ever started. Closing the model now gives back nearly all of it.

The line sits in the part of Llama Bro that every app shares, so every app built with it gets the memory back.

The handing back happens in the background, so the app does not freeze while it waits. An app that must be sure the memory is back before it does anything else can choose to wait for it. And starting the next model always waits for the last one to finish closing, so two models never take up memory at the same time.

## What this does not show

These are figures from my own tests on one setup, not a rule for every phone. They were also taken before a later change to how Llama Bro starts a model, which stopped the phone keeping a second copy of the model file in memory: [that story is here](/blog/what-happens-when-llama-cpp-loads-a-model-on-a-phone/), and [a first attempt at it crashed](/blog/my-five-line-memory-fix-crashed-both-ai-models-i-tried-on-their-first-question/). Since then the same model takes 3,489 MiB when ready rather than 5,558, and 3,449 MiB of that is the kind of memory this post is about, the kind the allocator keeps. The line that gives it back is still there, but I have not found a new measurement of what the app holds after closing.

## The details, for engineers

The story above is complete without this section. It is the exact code and figures.

- **The call.** `mallopt(M_PURGE, 0)` in `lb_model_free`, in the C++ bridge under the C API. It needs API level 28 or newer. What bionic's allocator was keeping is `[anon:libc_malloc]`: the freed repacked weights and the KV cache.

```cpp
#if defined(__ANDROID__)
    // bionic's allocator keeps the freed weights and KV cache (about the model's size) for reuse instead of
    // returning them; an app that closes a model expects that memory back (findings F49)
    mallopt(M_PURGE, 0);
#endif
```

- **The two measurements.** [The research notes](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f49) give two. In one, PSS after closing fell from 2,962 MiB to 82 MiB, against 43 MiB before the first load. In the other, the failing test (`LifecycleDeviceTest.closeDuringGenerationFreesMemory`) run again with the call in place, the app held 54 MiB before loading, 5,558 MiB loaded and 43 MiB after the close. The notes do not say why the two runs differ.
- **Every binding.** Because the call is below the C API, every binding gets it: Kotlin today; Flutter and Kotlin Multiplatform are planned.
- **Threads.** In Kotlin, `model.close()` returns at once and the free (with the purge) runs on a background thread. `closeAndJoin()` waits for it. Loading the next model waits for the previous close.
- **Later load change.** After `--load-mode none` became the phone default, `LifecycleDeviceTest` gives Qwen loaded at 3,489 MiB, native heap 3,449 MiB, against 5,558 MiB before. The notes give no after-close figure with that default.
- **llama-server.** llama.cpp, the open-source program Llama Bro is built on, never needs this call when it runs as its own server program: that program frees its memory by exiting.
