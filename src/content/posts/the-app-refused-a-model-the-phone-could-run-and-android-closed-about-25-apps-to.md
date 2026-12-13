---
title: The app refused a model the phone could run, and Android closed about 25 apps to make room
description: Llama Bro's demo app told me a phone did not have enough free memory for an AI model. The phone then ran the model without trouble. Why a phone has two answers to "how much memory is free", and why the app now warns instead of refusing.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [memory, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f128
  - docs/decisions.md#d57
  - docs/decisions.md#d33
  - docs/decisions.md#d45
  - docs/research/findings.md#f115
  - docs/research/findings.md#f124
  - sdk/README.md#context-size
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, with nothing sent over the internet, and a kit that other people's apps can build on to do the same. It comes with a demo app, a ready-made app that shows what the kit can do. Before the demo starts a model, it checks that the phone has enough free memory, because an app that takes too much gets closed by Android in the middle of whatever you were doing.

On my phone, a OnePlus 13, with everyday apps open, that check said no to a model. The model was Qwen3.5 4B, one of the AI models you can download and run on a phone. A model is, underneath, a very long list of numbers, and the "4B" in its name means this one has four billion of them. Later I started it anyway, without the app's check, and measured the phone's memory before and after. It started, it answered, and the phone carried on.

This post is about why the check was wrong, and what I changed because of it. It is one phone, one model and one moment, so read the numbers as what happened there.

## The short version

- A phone can report its free memory in two ways, and on mine they differed by more than 2 GB (gigabytes, the unit a phone's memory and storage are sold in).
- The smaller count leaves out memory that Android hands back by closing apps you are not using, such as a browser sitting in the background.
- The app used the smaller count, so it refused a model the phone could run. When the model started, Android quietly closed about 25 background apps to make room, and the model kept going.
- I changed the app to warn instead of refuse. What I have not solved is how to count the memory that background apps would give back.

## Two answers to one question

Memory is the phone's working space. A model has to be copied into it before it can answer anything, and it stays there while you chat.

Android keeps a lot of apps in memory that you are not using, so they open quickly when you come back. It calls these cached apps. The moment the app in front of you needs space, Android closes cached apps to make it. You do not notice, because nothing you were looking at has gone.

So "how much memory is free" has two honest answers. I measured both at the same moment, with the phone as I normally use it.

- The basic count, the one the app reads, said 5.7 GB. It counts the memory the phone can hand out without closing any app, so the cached apps' memory is not in it. Why the app uses this count, and not the one Android officially offers apps, is in [an earlier post](/blog/what-happens-when-llama-cpp-loads-a-model-on-a-phone/).
- Android's own figure, which it labels "Free RAM" (RAM is the phone's working memory), said 7.8 GB, and 3.2 GB of that was held by cached apps.

```sketch
kind: bars
alt: "Two counts of free memory on the same phone at the same moment: 5.7 gigabytes by the count the app used, and 7.8 gigabytes by Android's own, of which 3.2 gigabytes was held by cached apps."
caption: A OnePlus 13 with everyday apps open.
unit: GB
bars:
  - { label: The count the app used, value: 5.7, tone: soft }
  - { label: Android's own count, value: 7.8, tone: warm }
  - { label: "Of Android's count, held by cached apps", value: 3.2, tone: cool }
```

The app's check could not see the extra memory in the second count. It reads the first, and an app has no direct way to read how big the other apps in memory are.

## What the app's check was doing

The check takes the free memory by the basic count and subtracts what it wants to keep back. There are four things it subtracts.

- A safety margin: the amount of free memory at which Android starts closing apps. My record does not give its size on this phone.
- 0.67 GB for the part of this model that lets it look at pictures, which comes as a separate file.
- 1 GB for the model's notes on earlier chats, kept so that reopening one is quick. It only fills as chats go on, but the check counted all of it from the start.
- A spare half a gigabyte or so for whatever else grows during a chat.

What is left has to hold the model and the conversation. A longer conversation needs more memory, because the model keeps the whole of it in memory while it answers. If what was left could not hold the model and even the shortest conversation the app allows, the app said no ([the earlier decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d33)). Refusing has a reason: when an app takes more memory than Android can give it, Android closes the whole app at once, with no warning the app can catch and show you ([the record of that risk](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d45)).

At the moment I measured, those subtractions left about 2 GB, so the check would have said no. When the model did start, it and its picture file took about 3.45 GB.

By the app's arithmetic, the model could not fit. It started and ran.

## What happened when I started it anyway

To get past the check, I ran the model with llama.cpp on its own, without Llama Bro's app around it. llama.cpp is the free, open-source program that does the work of running the model, and Llama Bro is built on it. The model ran on the phone's AI chip, a part of the phone built for this kind of work, and I gave it room for the shortest conversation the app normally allows.

It started and it answered. Free memory by the basic count fell to 2.2 GB. Android closed about 25 cached apps to make room. Chrome, Files and Wellbeing (Android's screen-time app) were among them. The program running the model was not on the list ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f128)).

Android does the same for whichever app you open in front. The check had been treating memory that Android hands over freely as memory that was not there.

I think this applies to every phone with apps in the background, which is every phone. I measured one.

I saw a second case of the same shape on another day, in the demo's chat. The demo offers a list of models, and one of them is shown under the name Writer. A few minutes after downloading it, I switched the chat to it, and the demo said "Writer needs more memory than this phone has free right now", with 7.3 GB available. Nine minutes later the same model started in a new chat, and the same switch worked when I tried it again. I could not make it happen again on purpose. I put it down to the memory of that moment: a phone often keeps a file it has just saved in its working memory for a while, and the 3.3 GB file I had just downloaded was still there. I did not prove that ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f115)). The fix there was to the message, which now offers "Try again" first. The cause may not be the same as the first case, and the first is the one this post is about.

## What I changed

I made the check warn by default instead of refusing. When the check says there is no room even for the shortest conversation, Llama Bro now starts the model anyway with that shortest conversation, and tells the app what the check found. The demo shows a short note and offers a shorter conversation ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d57)). The arithmetic itself I left alone.

I chose this because the check was refusing on a figure it cannot measure, and a model that can run should not be refused for that.

This has a cost. A model that really does not fit now fails while it is starting, or later, when Android runs short and closes the app. The first is an error message you can see. The second is the app closing in the middle of a chat. Another app built with the Llama Bro kit, whose maker cannot accept that, can choose to keep the old refusal.

There is also a separate, earlier check, which an app can run before you download a model, to ask whether it is likely to fit at all. I did not change that one. For a model like this, it still says no.

## What is still open

Two things.

- **Counting what cached apps would free.** The fix I would like is for the check to add that memory in. The trouble is that an app cannot read how big the other apps are, so there is no number to add. I do not have a way to estimate it yet.
- **Counting the notes on earlier chats as they fill.** The 1 GB for them is counted from the start, though it fills slowly. Counting it as it fills would leave more room when a model starts. I have not changed this.

One more thing I noticed, which is smaller. After a model on the AI chip is closed, its memory comes back about a second later, not at once. So an app that starts the next model straight away sees about 2 GB less free memory than it should for that second, and can give it a shorter conversation than it needed to ([the record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f124)).

## The details, for engineers

The story above is complete without this section. These are the exact names and numbers.

- **The two counts.** `MemAvailable` from `/proc/meminfo`, kept by the Linux kernel underneath Android, is the first count. Android's "Free RAM" is the second, as `dumpsys meminfo` shows it. I took both before and after the load, with the list of processes that went away.
- **The budget.** `MemAvailable` less Android's low-memory threshold, the projector's file (0.67 GB), the whole prompt cache (1 GB) and the 512 MiB reserve. The projector is the part of a multimodal model that turns images into input; the prompt cache is the saved state of earlier chats. The reserve is `ModelConfig.memoryReserveMib`, and the app can change it ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d45)). The result was about 2 GB at the moment I measured.
- **What I ran.** Upstream llama-server, build b12352, with Qwen3.5 4B and its F16 projector on the NPU at a context of 4096 tokens, which is the smallest context the app normally allows. A token is the small piece a model works in, roughly a word or part of one, and the context is how many of them the model can hold for one conversation. The model took about 3.45 GB, and `MemAvailable` fell to 2.2 GB.
- **The new default.** `ModelConfig.memoryCheck` chooses. `MemoryCheck.Warn` is the default. When even 4096 tokens do not fit, it loads at the smallest context, or at a smaller `UpTo` ceiling, without the budget, and `LoadReport.memoryWarning` carries the check's numbers. `MemoryCheck.Refuse` keeps the old failure, `InsufficientMemory`. `Fixed` has no check, as before. `estimateFit`, the pre-download estimate, still reports `fits = false`.
- **The second case.** The Writer switch is a page-cache guess: the 3.3 GB just written was likely still in the page cache. `MemAvailable` was 3.7 GB while the model was loaded on the rerun.
- **The risk.** It is the one the earlier decision named: a model that does not fit now fails in the load itself, or through Android's low-memory killer, which ends the app without an exception.
- **Where this is written down for app developers.** The SDK guide's section on [context size](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/sdk/README.md#context-size).
- **What I did not test.** One phone, one model, one moment, with the apps I happened to have open. I did not count how often the refusal would have fired across a day.

If you want the longer story of where a model's memory goes, [the earlier post](/blog/what-happens-when-llama-cpp-loads-a-model-on-a-phone/) follows one model through the load.
