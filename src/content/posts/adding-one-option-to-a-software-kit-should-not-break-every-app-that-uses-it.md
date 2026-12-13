---
title: Adding one option to a software kit should not break every app that uses it
description: Apps that use my AI kit ask a model a question by filling in a form that lives in their code, and its settings shape the answer. My form had 11 settings; the program underneath takes 69 items. I rebuilt the form so that adding the rest cannot break apps already made with it.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [methodology, Llama Bro]
sources:
  - docs/research/findings.md#f37
  - docs/research/findings.md#f45
  - docs/research/findings.md#f46
  - sdk/README.md#request-options
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. Part of it is a kit for other developers: ready-made code they put inside their own apps, so that their app can ask an AI model a question without them writing that part themselves. My claim in this post is about any kit like that. When an app uses the kit, it fills in a form to say what it wants. That form should be built so that the kit can add options later without breaking the apps that already use it.

## The form that was about to break

Nobody sees this form on screen. It lives in the app's code. To ask a model a question, the app fills it in: the question goes in one blank, and settings go in the others. The settings shape how the model words its answer, such as how adventurous it is allowed to be when it picks its next word. My form had 11 of them.

Under the kit is a program called llama-server. It comes from the makers of llama.cpp, the free, open-source program that does the work of running the model. llama-server can take 69 different items with each question, and about 30 of them are settings of this kind. So more settings were going to be added to my form.

I had written the form in the most ordinary way for the programming language I use: as a fixed list of blanks, in a fixed order. That is a trap, and nothing warns you about it. An app's code is written to match that exact list. Give it a kit whose form has one more blank, and the two no longer match. The app does not find out when its developer is putting it together. It finds out later, while someone is using it, and stops with an error. I found this by reading the code, not by watching an app fail, and I also found that [nothing in the project would have caught it](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f37).

## What I did instead

I changed the forms that will grow. Now an app names only the blanks it wants to fill. The rest are left out of the question, so the model's recommended settings and llama-server's own defaults are used. Because an app no longer has to match the whole list, a new blank cannot upset it. Small forms that will never grow stayed as they were.

Three things made me trust the change.

- **Old questions go out exactly as before.** Before the change, I saved nine complete questions exactly as the old code sent them. The new code sends the same nine, to the last character, apart from one small change I made on purpose and wrote down.
- **Nothing is left out.** I added 20 more settings, so the form now has 31. A few more items have their own blank or are filled in by the kit itself, and the other 31 that llama-server takes can still be sent, through a catch-all slot. If a new version of llama-server adds an item, an automatic test fails, so the new item cannot be forgotten ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f46)).
- **The new settings do what they should.** An AI model makes some of its word choices at random, so the same question can get two different answers. A number called a seed fixes those choices, so the same question gets the same answer every time. With a seed set, I sent five questions that used the new settings, both through the kit and straight to llama-server. Every answer matched.

## A check that fails when anyone changes the form

A rule that depends on remembering is not a rule. So before each new version of the kit is made, an automatic check now writes down everything in the kit that an app can use, and compares that list with the last one a person approved. If something changed that nobody chose, the new version is not made.

Two free tools already do this. Neither worked on my kit, because of a change in a newer version of Android's tools for making apps. One of them stopped with an error. The other quietly did nothing. I got that second one working by connecting it up by hand. To prove it could fail, I added one new thing for apps to use, and the check refused to make the kit ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f45)). Now, when I mean to change the list, it takes one command, and the new list is reviewed and saved next to the code.

## The strongest objection

This costs more. Forms built this way take more code to write than the plain fixed list, and my hand-made connection is a stopgap that I will drop once the tool that stopped with an error works with Android's newer tools. It also only protects the shape of the form: it says nothing about whether a setting still behaves the same after it changes.

I accept all of that, and I do not apply it to every form. Where a form is small and will not grow, I kept the plain fixed list. The rule is for the forms you already know will gain options, because those are the ones where the cost arrives later and lands on someone else's app.

## What I tested and what I did not

One kit, one set of forms, checked against one version of llama-server. I did not make an old app and watch it fail with a new kit. The claim that it would comes from how the code works, and from the finding that nothing in the project would have caught it. I think that is enough to build the check first. If your kit has a form with 11 blanks and the program under it takes 69 items, it is worth doing before you add the twelfth.

## The details, for engineers

Everything above is the whole argument. This section is the exact names and versions, for anyone who wants to check the work or do the same.

- **The fixed list.** The forms were Kotlin `data class`es, such as `ChatRequest` and `Sampling`. Adding a property changes the constructor, `copy()` and `componentN()` signatures, so code compiled against the old version fails at run time. `Sampling` had 11 fields.
- **llama-server's fields.** Its completion schema has 70 `add` calls, one of them commented out (`t_max_prompt_ms`), so 69 live fields. About 30 are sampling settings, the settings that steer how the model picks each next piece of a word.
- **The builder.** Types that will grow are now built through a builder, a block where you set only what you need. This is from the kit's guide:

  ```kotlin
  chat.send("…") { sampling { temperature = 0f } }   // this send only
  ```

  `ChatRequest`, `Sampling`, `Reasoning` and `LlamaBroConfig` are built with `X { }` and changed with `copy { }`. Small value types that will not grow may stay data classes.
- **Where the 69 fields went.** Typed now: 31 in `Sampling` (the old 11 plus 20), plus `stop` and three reasoning fields. Three more, `stream`, `stream_options` and `return_progress`, are set by the SDK itself. The other 31 are reachable only through `extra`, each with its reason in the test `everySchemaSamplingFieldMapped`, which fails on an upgrade that adds a field.
- **The nine requests.** Recorded from the old code and reproduced byte for byte by the builders. The one deliberate difference: `extra` with a nested `chat_template_kwargs` now keeps `enable_thinking`.
- **The five seeded requests.** DRY with XTC, Mirostat 2, typical-p with dynamic temperature, top-n-sigma and min-keep, adaptive-p, and logit bias with ignore EOS. Each gave identical output through the kit's C API and through upstream `llama-server`.
- **The two tools.** Kotlin Gradle Plugin 2.3.10's own ABI validation, and the Binary Compatibility Validator (BCV) 0.18.1. With AGP 9's built-in Kotlin, the build applies `com.android.library` only, not `org.jetbrains.kotlin.android`. KGP's `kotlin` extension then never gets `abiValidation` (`Unresolved reference 'abiValidation'`), and BCV, which only configures itself on the `kotlin.android`, `.jvm` or `.multiplatform` plugins, adds no tasks.
- **The hand wiring.** BCV's `KotlinApiBuildTask` is fed the release variant's class directories through AGP's variant API, plus `KotlinApiCompareTask`. The API dump lists 72 public classes. Adding `public fun mutationProbe()` failed `apiCheck`. A reviewed change is `./gradlew -p sdk :llamabro:apiDump`, committed with the code. When KGP's validation supports AGP's built-in Kotlin, I switch to it and drop the wiring.
- **The constructor trap.** A `private constructor` called from a nested `Builder` makes the compiler emit a public synthetic accessor constructor, which BCV lists. An `internal constructor` does not, so public classes use `internal`.
