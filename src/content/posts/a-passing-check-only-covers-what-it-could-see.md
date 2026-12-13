---
title: A passing check only covers what it could see
description: Three automatic checks on my Android app passed because they could not see the problem, and none of them said so. What each one read, and the two questions I now ask of any check.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [testing, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f204
  - docs/research/findings.md#f200
  - docs/research/findings.md#f209
derived: []
asides: []
---

A green pass does not mean "nothing is wrong". It means "nothing is wrong in what this check could look at", and a check rarely tells you where its eyes stop.

I found three of these in [Llama Bro](/projects/llama-bro/), my app and the kit other apps can use for running AI models on an Android phone, with nothing sent over the internet. Each is an automatic check that runs before I accept a change to my code. Each one passed while part of what it was meant to catch was out of its sight.

Two earlier posts cover nearby ground. [A test you have never seen fail is not a test](/blog/a-test-you-have-never-seen-fail-is-not-a-test/) is about proving a check can go red at all. [A test that checks an answer repeats is not a test that it is right](/blog/a-test-that-checks-an-answer-repeats-is-not-a-test-that-it-is-right/) is about a test's idea of a right answer. This one is about what a check is able to read, and whether it admits when it read nothing.

## A stress test that read the wrong place

Android has a tool called monkey that taps and swipes at random inside an app, much as a toddler would, to see if anything breaks. Llama Bro comes with a small sample app that shows what it can do. One of my checks lets monkey loose on that sample app for a while, and passes if nothing goes wrong.

Two things were wrong. The first was loud: monkey stops when any app on the device crashes, not just the one it is tapping. The check runs on a pretend phone that runs on my computer, and when that pretend phone's own home screen crashed, my check failed for a reason that had nothing to do with my app. I changed one setting, so monkey now keeps going when some other app crashes ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f204)).

The second was quiet, and it is the one that matters. I made the part of the app that answers your taps stop responding for two minutes. To a person, that is an app frozen solid. The check passed. Android had noticed, and wrote an "app not responding" entry in its own log. But the check reads only what monkey prints, and monkey did not print the freeze. My own note said a failure of this check meant a crash or a freeze. It was wrong both ways: another app's crash could fail it, and a freeze could pass it.

The fix was to read something that does carry the failure. The check now times how long that part of the app takes to answer, and fails if it takes more than five seconds. A 20-second freeze now fails it.

## A code checker that skipped what it could not read

The second is a code checker: a tool that reads my code and looks for mistakes and risky habits. It can stop a change from going in when it finds one.

Some of its rules only work if the checker knows what each name in the code refers to. For two kinds of names it did not know. Both are code that gets written for me, automatically, during the step that turns my code into an app, rather than code I typed myself. One kind packs data up so it can be saved or sent, and unpacks it again. The other holds a few build settings, such as the version number. The checker could not tell what those names meant, so it quietly skipped every rule that needed them, and the check still passed. Nothing in its normal report said so. Only when I asked it for a detailed log did it list each name it could not work out.

So "I checked everything" and "I checked what I could read" looked identical. I changed two things so the checker can now read both kinds of names; [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f200) and the section at the end have the details. The fix copies how this version of the checker sets itself up, so it may need another look when the checker is updated. The part I care about most: if the checker meets a kind of build it cannot set up this way, it now prints a warning that names it. It says out loud when it cannot look.

## A build tool that remembered the old code

The third is smaller, and I do not know its cause. The tool that turns my code into an app keeps itself running in the background between runs, so the next one starts faster. After I changed Llama Bro's kit, the code checker ran inside that same leftover copy, the one that had handled the earlier version of the code. It claimed one of my functions, a named piece of code, did not exist, and reported a mistake that was not there. The same code passed when the tool started from scratch.

That one failed, which is the useful direction. What I did not measure is the other direction: whether the leftover copy can also hide a real mistake. By my reading, a name read wrongly can as easily silence a rule as trip one. That is reasoning, not a measurement, and [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f209) says so. The checks now start the tool from scratch every time, which adds about 25 seconds to each run. A check that sees an old copy of the code is looking at something other than the code I am about to accept.

## The objection

The fair objection is that this is a lot of care for tools that mostly work. Every check has gaps, and a team that chases every one never ships. I agree that you cannot make a check see everything.

But these were not gaps at the edge. Each was the case the check exists for: a freeze, a risky habit in code that gets written for me, a change to the kit. And none of them looked broken. So I now ask two questions when I add a check or trust one: what does it actually read, and would it tell me if it read nothing? If the answer to the second is no, the pass is only as wide as my guess about what it could see.

These runs were on one pretend phone and one Mac, with one run of random taps for the monkey test, so they show what went wrong in my setup, not how often it goes wrong elsewhere. The code is in the [Llama Bro repository](https://github.com/whyisitworking/llama-bro).

## The details, for engineers

Everything above is the whole story. This section names the tools and the exact changes.

- **The monkey test.** The pretend phone is the `Demo_API35` emulator, and the home screen that crashed is its launcher. `monkey -p` stops at a crash of any app; the setting is `--ignore-crashes`. A crash of the demo still fails the test. The freeze was the demo's main thread blocked for two minutes: Android logged the ANR, and the output the test reads did not report it. `MonkeyTest` now times the main thread and fails at 5 s; a 20 s block fails with "the main thread took 20.02 s to answer".
- **The code checker.** It is detekt 2.0.0-alpha.3, checking Kotlin. Its type-resolving tasks analyse Kotlin on their own, without compiler plugins, and do not get the variant's javac output. So `X.serializer()` of an in-module `@Serializable` class (the code the serialization compiler plugin writes) and every use of `BuildConfig` were unresolved references, and the rules that need types skipped them without failing the build. They showed up only with `debug` on.
- **The checker's fix.** For the plugin's code, calls now use the reified `serializer<T>()`, which the checker resolves and which compiles to the same generated serializer. For `BuildConfig`, the task's classpath convention is set to the variant's Kotlin output and libraries, as the plugin's own is, plus javac's output, and the task depends on javac. That mirrors what this detekt version sets. A warning names any Android variant it cannot wire.
- **The leftover build tool.** It is the Gradle daemon. After an SDK change, `qualityCheck` in the daemon that had built the earlier code reported `countTokens` as unresolved, a false `RedundantSuspendModifier`. The same tree passed with `--no-daemon`. The quality steps of `sdk/scripts/check.sh` and `demo/scripts/check.sh` now run in a new Gradle process.
