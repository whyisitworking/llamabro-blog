---
title: The same code passed its test on a Mac and failed three requests on an Android phone
description: My phone app's AI engine answered exactly like the original program it copies when I tested it on a Mac. On a real phone, 3 of 75 test requests got an error that blamed the engine itself instead. The cause was a setting that hid one small record from the rest of the app. Showing it fixed all three, and it is why I test on the phone itself.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [llama.cpp, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f76
  - docs/testing.md#device-steps---device
derived:
  - { value: "75", from: "77 - 2" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, with nothing sent over the internet, and the kit other apps can use to do the same. Inside it, an app never talks to the model directly. It sends requests, messages such as "answer this question", to a part I call the engine, which passes them to the model and sends the answers back. The engine takes requests in exactly the same form as a well-known program that comes with llama.cpp, the free, open-source program that does the work of running the model. That program is a server: it waits for requests and answers them.

To check that my engine behaves like that original server, I send both of them the same list of requests and compare what each one says back. On a Mac the two matched. On a phone, three requests did not. Two were ordinary requests that the original server answered. The third was garbled on purpose, and the original server politely said so. My engine answered all three with an error that means "something broke on my side". Nothing was wrong with the AI model. The cause was one small record that I had hidden by accident.

## The short version

- I test my engine by sending it a fixed list of requests and comparing its answers with the original server's.
- On the Mac, everything matched. On a OnePlus 13 phone, 72 of 75 requests matched and 3 did not.
- All 3 went wrong when something needed to be reported as an error. The engine blamed itself instead of answering, or instead of telling the app what was wrong with its request.
- The AI model and the phone's AI chip were fine. Two parts of my program could not agree on what one kind of error was, because a setting of mine hid a small record one of them needed.
- The fix only changed what is hidden. No code changed. After it, 75 of 75 matched.
- The Mac could not have shown this, which is why the same comparison also runs on the phone.

## What I compare, and where

The comparison sends the same list of requests to two programs, the original llama.cpp server and my engine, and checks that the answers are the same. The list has 77 requests. 2 of them are always left out on purpose, on the Mac as well, so 75 are compared ([the test steps](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/testing.md#device-steps---device)).

On the phone, both programs run the model on the phone's AI chip, the part of it built for this kind of work. The model is Qwen3.5 4B, one of the AI models you can download and run on a phone. Each program writes down what it is doing as it starts, and both of those records showed the whole model running on the AI chip, so neither had quietly switched to the phone's main processor. The answers also made sense: "Tokyo", a list of the four planets closest to the Sun, and a short filled-in form with a name and an age. That check matters, because two programs can agree with each other and both be wrong.

## What went wrong

Before the fix, 72 of the 75 matched. The other three all went wrong when my engine had to report an error.

```sketch
kind: stack
alt: Of 75 requests sent to the phone, 72 got the same answer as the original server and 3 did not.
caption: The comparison on a OnePlus 13, before the fix.
unit: requests
parts:
  - { label: Matched, value: 72, tone: soft }
  - { label: Different, value: 3, tone: warm }
```

First, a word about error codes. A server answers every request with a number as well as the answer. A 400 means "your request was wrong". A 500 means "I broke". A good server blames the sender when the sender is at fault, because that tells the app what to fix.

Two of the three requests used one particular option. Some apps let the model use helpers, small jobs the app can do for it when asked, which are called tools. An app can also tell the model which one helper it must use for this answer. The original server accepted that and answered. My engine answered 500, "I broke". So on Android, any app that told the model which helper to use got an error instead of an answer.

The third request was garbled on purpose, written so that it could not be read. The original server answered 400, telling the app its request was wrong. My engine answered 500, blaming itself.

Three requests out of 75 is a small number. But the first two mean that every app which picks the helper gets an error instead of an answer, and the third means an app cannot tell its user what was wrong with what they sent.

## Why the Mac never saw it

The mistake was not in what the model wrote. The phone's AI chip produced the right text. It was in how the engine reacts when something goes wrong.

When a program meets a bad request, it raises an error: it stops what it was doing and hands the problem upwards. Somewhere above, a piece of code is waiting that says "I deal with that kind of error". It is called a catch. Each catch is written for one kind of error, so when an error arrives, the system checks whether it is the kind that catch was written for. If it is not, the error is passed further up.

My engine is not one file. It is several files of code that are loaded together, and each of them is called a library. The error in this story is raised in one of them, a library that comes from llama.cpp. The catches waiting for it are in another, my own library, because mine includes the original server's code.

Here is the trap. To recognise a kind of error, each library carries its own small record of it, like a name tag that says what kind of error this is. I had set my library to hide almost everything inside it from the other libraries, and to show only a short list of names. My notes do not say why the list was that short. That setting hid my library's name tag for this kind of error, so the program ended up with two name tags for the same kind of error instead of one shared tag.

On Android, the check asks whether the error's name tag and the catch's name tag are the very same tag, kept in the same spot in the phone's memory. Two separate tags sit in two separate spots, so the answer was no. The catch let its own kind of error go by. The error went on to a last catch, whose job is "something unexpected happened", and that one always answers 500.

```sketch
kind: flow
alt: The error is raised in one library, but the catch in another library holds a separate copy of its name tag, so the catch misses it and the last catch answers 500.
steps:
  - { label: A library raises the error }
  - { label: The catch checks the name tag, note: Android checks where each tag is kept }
  - { label: "Two copies, so no match", tone: warm }
  - { label: The last catch answers 500 }
```

A Mac does the check differently. It reads what is written on the two tags, not where they are kept. Both tags say the same thing, so the catch recognises the error and handles it as intended. The Mac tests were not wrong. They were testing a system that does this one check in a different way.

The original server did not have the problem either, because it is put together with nothing hidden, so its libraries end up sharing one tag.

## The fix

I added these name tags to the short list of things my library shows. That is a change to the list, with no change to any code. With the tags on show, the phone gives both libraries one shared tag, as it does for the original server.

I also added a check that fails if that one name tag is ever hidden again. It runs each time the kit is packaged up for other apps to use. After the fix, the same run on the same phone gave 75 of 75 identical answers.

## What this does and does not cover

This was one phone, a OnePlus 13, and one model running on its AI chip. The comparison on the phone is built for that chip only. It does not test the main processor or the graphics chip.

The rule behind it is general: any kind of error that is raised in one library and caught in another needs its name tag shared. The tags I now show cover all such errors at once. But I only saw this one fail, on the three requests above. A test that runs only on the Mac cannot find this kind of mistake. That is why the comparison also runs on the phone, as a separate step in my tests.

## The details, for engineers

The story above is complete without this section. These are the exact things I changed and checked.

- **Phone and model.** OnePlus 13, Qwen3.5 4B with its multimodal projector file, run with `-dev HTP0 -ngl 99`. Both logs show `offloaded 34/34 layers` and `HTP0 model buffer size = 2856.64 MiB`. The runs were on 2026-11-07.
- **Which programs.** `llama-server` and `lb-run` are both built in the Snapdragon Docker image from the same tree and CMake file, using `build-device-tools.sh`, and run from `/data/local/tmp`. The script is `sdk/native/tests/device-contract/run.sh`.
- **The three diffs.** `x-12-tool-choice-named` and `x-36-error-bad-tool-choice` (`tool_choice` as an object): original server answers, SDK returned 500 `type must be string, but is object`. `x-31-error-bad-json`: original server 400 `invalid_request_error`, SDK 500 `server_error`.
- **The cause.** `libllamabro.so` exported only `lb_*` and `JNI_OnLoad` through `exports.map`, so its copy of `common_json_error`'s type info was local. `llvm-nm -D` showed `V _ZTI17common_json_error` in `libllama-common.so` and `d` in `libllamabro.so`. Android's libc++abi matches a `catch` by type info address. The catches hit were `json_value`'s `catch (const common_json_error &)` in `server-common.h`, whose fallback reads an object `tool_choice`, and the 400 branch of the exception wrapper in `bridge/src/upstream.cpp`, which is copied from `server.cpp`. Both fell through to `catch (const std::exception &)`, that is, 500. macOS compares type info by name.
- **The fix.** `exports.map` also exports type info (`_ZTI*`, `_ZTS*`) and no code; the "name tag" in the story is this type info. The dynamic linker then gives both libraries one copy, as for `llama-server`. `check-aar.sh` allows those symbols and fails if `_ZTI17common_json_error` is not exported.
- **Where it runs.** My notes call this comparison the contract. On the phone it is `check.sh --device`, the `device-contract` step. It passes only on "N/N identical", with a narrow exception for a streamed reply that splits at a near-tie. The script also prints the first replies, so two identical wrong answers cannot pass ([the test steps](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/testing.md#device-steps---device)).

The full record of this finding is [here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f76), and the code is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
