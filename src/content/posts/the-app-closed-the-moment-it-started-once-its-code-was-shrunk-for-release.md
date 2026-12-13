---
title: The app closed the moment it started, once its code was shrunk for release
description: A test app built on Llama Bro worked every time while I was building it. The smaller version made for people to install closed the instant it opened. A tool that shrinks apps had renamed parts of the app, and the part of Llama Bro that runs the AI model finds those parts by name. What went wrong, the list of names Llama Bro now protects, and the clear error message that replaces the crash.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [Llama Bro, testing, llama.cpp]
sources:
  - docs/research/findings.md#f28
  - docs/decisions.md#d20
  - docs/architecture.md#22-coordinates-and-packaging
  - docs/testing.md#device-steps---device
  - sdk/llamabro/consumer-rules.pro
  - sdk/native/jni/lb_jni.cpp
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) lets an Android phone run an AI model itself, with nothing sent over the internet. It comes in two forms. One is a ready-made app. The other is a kit: a set of ready-made parts that another developer can add to their own app, so that their app can run AI models too. Inside both is the part that actually runs the model. I call it the engine below.

This post is about the kit. One of my test apps, a small app I use to try the kit out, worked every time I ran it while I was building it. Then I prepared it the way an app is prepared for Google's app store, as the version people would install. That version closed the moment it was opened, before it could show a single screen. There was no error message to read, only an app that vanished.

## The short version

- Before an app goes out to people, a tool squeezes it to make it smaller. One of the things the tool does is rename parts of the app to short, meaningless names.
- Llama Bro's engine finds some parts of the app by looking up their names. After the renaming, the names it looked for no longer existed, so the app closed as soon as it opened.
- The kit now carries a list of names the shrinking tool must leave alone, and every app that uses the kit gets that list without doing anything.
- If a lookup fails anyway, the app now gets a clear error that says what is missing, instead of closing without a word.
- With the fix, the shrunken test app started, got an AI model running and wrote an answer.

## What happened

An Android app is made of instructions that programmers write, called code. Code is written in a programming language, a set of words and rules a computer can follow, and an Android app usually holds two languages. Most of the app is written in one called Kotlin. Llama Bro's engine is written in another, called C++. The engine is built on llama.cpp, a free program whose code anyone can read and reuse, which does the work of running the model.

The two halves have to work together. The engine does that by asking for a part of the Kotlin half by its name, the way you would look someone up in a phone book.

When a developer prepares the version of an app that people will install, a shrinking tool runs over it. It makes the app smaller and harder to take apart. Among other things, it renames the parts of the app: a part with a readable name becomes `a`, the next one `b`. That is fine for the Kotlin half, which is updated to use the new names everywhere. It is not fine for the engine, which still looks for the old names.

That is exactly what happened. The shrunken version of my test app closed at the very first moment the engine started up. The tool had renamed several parts that the engine looks up by name, and the lookup found nothing ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f28)).

```sketch
kind: flow
alt: The shrinking tool renames parts of the app, the engine looks one up by its old name, finds nothing, and the app closes.
steps:
  - { label: The shrinking tool renames parts, note: a readable name becomes "a" }
  - { label: The engine looks it up by the old name, note: at start-up }
  - { label: Nothing is found, note: the app closes, tone: warm }
```

I should say plainly that this was my own test app, prepared by me. I do not know how many other apps would have hit it. But any app using the kit that is shrunk this way before it goes out would have met the same crash had I not fixed it.

## The fix has two parts

**The keep list.** The shrinking tool can be told to leave certain names alone. Llama Bro's kit now comes with a file that lists them, and an app that uses the kit picks that file up with no work of its own. The list names every part of the app that the engine looks up. It also protects the parts the engine hands things back to, such as the part that collects each new bit of an answer as the model writes it.

**A clear failure.** The second part is for the day someone's app is set up wrong in a way I did not think of. When the engine starts, it looks up each name it needs, one after another. Before the fix, one failed lookup closed the app on the spot. Now every lookup is checked. If one fails, the engine writes a line in the log, a running list of messages an app keeps for its developer. The line says which name was not found and that the list of protected names may be missing. Then the engine reports that it could not start. The app gets an ordinary error that it can show to the person using it, instead of simply vanishing.

That second part matters more than it sounds. A crash with no message sends the developer hunting in the wrong place. An error that names the missing part sends them to the right one.

## Did it work?

Yes. With the keep list in place, the shrunken test app started. It got Llama 3.2 3B running, one of the AI models you can download and run on a phone, and wrote an answer.

The answer was short: 6 pieces of words, the small pieces an AI model reads and writes in. That is enough to show the model ran after the fix. It is far too little to say how fast it would run for you, and the record does not say which phone it was on. The speeds it recorded are in the details at the end. For measured speeds on a named phone, see [the benchmark reports](/benchmarks/).

## What is still open

The keep list is only as good as my knowledge of what the engine looks up. If I teach the engine to look up a new name and forget to add that name to the list, the same crash can come back for any app that is shrunk this way.

My protection against that is a rule about testing. Among the tests I run on a real phone, one takes the shrunken version of the test app, squeezed the way a real app would be, and makes it get a model running. The record names this as the test that guards the keep list ([how the phone tests are set up](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/testing.md#device-steps---device)). If someone adds a lookup without adding its name, that test should fail, with the clear message from the second part of the fix.

## The details, for engineers

The story above is complete without this section. This is the exact list and the exact failure.

- **The names.** The SDK is the kit. The shrinking tool is R8, which a release build runs to minify the app. The system that connects the Kotlin and C++ halves is JNI. The speeds of the 6-token answer were 62.9 tokens a second reading the prompt and 17.9 a second writing the reply.

- **The failure.** The minified sample, the `minimal` sample's release build type (shrunk, signed with the debug key), aborted in `JNI_OnLoad`. The log showed the abort at `JNI_OnLoad+460`. R8 had renamed `NativeBridge`, `RequestSink`, `NativeError` and the listener interfaces.
- **The check that replaced the abort.** `JNI_OnLoad` looks up each class and method it needs. On a failed lookup it clears any pending exception, logs `JNI_OnLoad: <what> not found (R8 keep rules missing?)` and returns `JNI_ERR`. `System.loadLibrary` then throws `UnsatisfiedLinkError`, which an app can catch, where a null class used to abort the runtime.
- **The rules.** They live in `sdk/llamabro/consumer-rules.pro`, shipped in the AAR (the package an Android library is distributed as), and apply to every app that minifies with R8:

```
-keep class com.suhel.llamabro.internal.NativeBridge {
    native <methods>;
}
-keep interface com.suhel.llamabro.spi.RequestSink { *; }
-keep interface com.suhel.llamabro.internal.ProgressListener { *; }
-keep interface com.suhel.llamabro.internal.LogListener { *; }
-keep class com.suhel.llamabro.spi.NativeError {
    <init>(int, java.lang.String);
}
```

- **Why these.** `JNI_OnLoad` registers the native methods on `NativeBridge`, and the native threads call methods on the sink and listener interfaces and construct a `NativeError`.
- **One more rule in the same file.** Backend artifacts, the add-on packages that let the engine use the phone's graphics chip or AI chip, name their installer class in the app's manifest, and the core creates it by that name with reflection. A second rule keeps every `BackendInstaller` implementation and its public constructor. Without it the backend would be reported as failed instead of loading.
- **The rule for contributors.** Any class the native code looks up by name must be listed in `consumer-rules.pro`. The decision record puts it as shipping R8 keep rules for every class the JNI layer looks up, so that app shrinking does not break the JNI layer ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d20)).
- **The regression check.** Each acceptance flavour's minified release build loads a model on the device, which exercises the keep rules.

The SDK and the demo app are in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
