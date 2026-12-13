---
title: A test waited more than three hours for the app to let go of an AI model
description: One of my automatic phone tests started at 13:51 and was still waiting when I looked at 17:15. It was waiting for the app to hand back an AI model it had borrowed for voice chat, so the model could be cleared out of the phone's memory. The app never handed it back. Why, and the fix.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [testing, voice, Android, Llama Bro]
sources:
  - docs/research/findings.md#f195
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/voice/VoiceConversation.kt
  - demo/app/src/test/kotlin/com/suhel/llamabro/demo/voice/VoiceConversationTest.kt
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/runtime/ModelHost.kt
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app, and the kit other apps can use, for downloading an AI model onto an Android phone and using it with nothing sent over the internet. One of the things you can do with it is talk: you speak, and the phone answers out loud. I call that voice mode.

Before I change the app, I run automatic tests on it. Some of them run on a real phone: a test opens the app, taps and speaks the way a person would, and reports whether anything broke. One of those tests began at 13:51 and did not finish. At 17:15 I connected a debugger, a tool that shows where a running program has stopped, and the test was still waiting. That is more than three hours, in a test that should take seconds.

It was waiting for the app to give back the AI model it had been using for voice mode. The app never gave it back. This post is about why, and the small change that fixed it.

## The short version

- While voice mode is open, it holds on to the AI model. When you close voice mode, it is meant to let the model go.
- Letting go was the very last thing closing voice mode did. If anything went wrong before that, it never happened.
- Anything that then needed the model gone, such as switching to another model, had to wait. It waited for ever.
- The fix makes voice mode let go of the model whatever goes wrong before. Four new tests make the old failures happen on purpose and check that it does.

## What the test was waiting for

An AI model takes up a lot of the phone's memory. To make room, for example when you switch to a different model, the app clears the old one out. But it cannot clear it while some part of the app is still using it. So first it asks for the model back, and waits until every part that is using it has given it back. It is like a library that cannot take a book away for repair while someone has it on loan.

Voice mode is one of those borrowers. It borrows the model when it opens, and gives it back when it closes.

Closing voice mode is a short list of steps, done one after another:

```sketch
kind: flow
alt: Closing voice mode stops the microphone, saves the reply that was being spoken, ends the conversation, and only then hands back the model.
steps:
  - { label: Stop listening }
  - { label: Save the reply being spoken }
  - { label: End the conversation }
  - { label: Hand back the model, note: The very last step, tone: warm }
```

A list like this has a weakness. If a step before the last one fails, or the list is cut off partway, the steps after it never run. Here the last one was the one that mattered.

## Two ways the last step was skipped

My notes on the project describe two things that could stop the list before its last step ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f195)).

**Saving the reply failed.** If you close voice mode while the phone is in the middle of speaking, the half-spoken reply is saved into the chat, marked as stopped. If saving it fails, say because the phone's storage is full, the list stopped there, and the model was never given back. My new tests make saving fail on purpose to copy this; I do not know how often it happens on a real phone.

**The test switched the app off in the middle of closing.** When one of my phone tests finishes, it switches off everything the app is still doing, all at once. A person's phone never does this; only the tests do. If voice mode was partway through closing at that moment, its list was cut off there, and the model was never given back.

## How the phone test hit it

The test that hung is one that finishes with voice mode still open. The two other voice tests like it tap "Close voice mode" first, so voice mode has closed properly before they end. This one does not, so voice mode starts closing on its own just as the test ends.

The first step of closing is to stop listening to the microphone, and that takes a moment. In that moment, the test switched everything off. Voice mode's list stopped at its first step, and the step that gives the model back never ran.

```sketch
kind: flow
alt: As the test ends, voice mode starts closing, but the test switches the app off while voice mode stops the microphone, so the last step never runs and the model is never handed back.
steps:
  - { label: The test ends, note: Voice mode starts closing }
  - { label: It stops the microphone, note: A short wait }
  - { label: The test switches the app off, tone: soft }
  - { label: The hand-back never runs, tone: warm }
  - { label: "The test waits, for ever" }
```

Then the test asked the app for the model back, and waited. It waited from 13:51 until 17:15, when the debugger showed where it was.

## What it would have done in the real app

On a person's phone, nothing switches the app off in the middle like that, so the second way could not happen. The first could. If saving a stopped reply failed, voice mode kept hold of the model. You would then pick another model, and it would never be ready.

That is worse than a slow test.

## The fix

The steps of closing voice mode are now arranged so that, however the first ones end, by failing or by being cut off, the model is still given back at the end. A second, smaller safeguard covers the case where the test switches the app off before closing has even begun: the model is given back then too. The details are below, for engineers.

To check it, there are now four tests that run on my computer, without a phone. Each one makes one version of the failure happen on purpose, then asks for the model back and allows 2 seconds for it. If it takes longer, the test fails instead of waiting for ever.

## What this does not tell you

This was found in one test, on one phone, and the fix is checked by tests I wrote for it. I have not measured how often a real person would meet the first way, a stopped reply that cannot be saved. I only know that, before the fix, it was possible.

## The details, for engineers

The story above is complete without this section. These are the exact pieces.

- **Not the logo-screen hang.** This is a different fault from [the time the app sat on its logo screen for three hours](/blog/the-app-stayed-on-its-logo-screen-for-three-hours-because-it-and-its-test-were-e/). That hang froze every test at the very start, and a person opening the app never met it. This one happened as one test ended, and the exception path could reach a person.
- **"Switched off" means cancelled.** The app does its work as coroutines. At teardown the test's container cancels the app's scope. A cancelled task does not stop on the spot: it runs on until its next suspension point, and stops there. Voice mode's steps run one at a time in an actor, so a step still queued when the scope was cancelled never started at all, and none of its teardown ran.
- **Which journeys.** The hanging journey is the only one of the three voice journeys like it that ends with the session open; the other two tap "Close voice mode" first. It turns the microphone off and on and checks that nothing is heard while it is off. As it finished, the activity's screen closed, and that asked the session to end.
- **The microphone wait.** In tests the microphone is replaced by a scripted stand-in that feeds the app made-up sound, a small piece at a time. At teardown it was in the middle of reading one piece, 50 milliseconds long, and the end of the session had to wait for that read.
- **One more case covered by part one.** When the conversation is ended from the model's end rather than by the person, the microphone is now also muted and the screen says the model stopped talking.
- **Part two, in plain words.** For a closing step that never starts, a second small task holds the lease for voice mode. It does nothing but wait, and when it is cancelled its last act is to release the lease. It is started so that this still happens even if the scope is already cancelled when the task is created.
- **The four tests, in plain words.** Close voice mode while it waits for the microphone, then cancel the app's tasks; cancel the app's tasks before any closing step has run; make saving the stopped reply fail while voice mode closes; end the conversation from the model's end while saving fails (the microphone must be muted and the screen must say the model stopped talking). In every one the model must be released.

- **What waits.** `ModelHost.release` closes the model in use and waits for every lease on it to be released. A model that is still leased is closed once its leases are, and `release` waits for that too. Voice mode holds one lease for as long as its session is open.
- **Where it ran.** The session's end was `endSession`, run as a step of an actor on the app's scope. The actor runs steps one at a time, so a step queued behind a cancelled one never starts.
- **The path in the journey.** The journey is `VoiceModeJourneys.theMicMutesAndNothingIsHeardUntilItIsOn`, which started at 13:51:04 and was in `AppContainer.close`, at `host.release()`, when the debugger attached at 17:15. At its teardown the activity's stop asked the session to end while the scripted microphone's reader (`ScriptedRoom`) was inside a 50 ms block. The container then cancelled its scope during that wait.
- **The second path.** An exception in saving the stopped reply, thrown out of `endReply()`, skipped everything after it in `endSession`.
- **The fix, part one.** The teardown is a `finally`. Inside it, a second, nested `finally` makes the hand-back run even when a close throws. This is the code:

```kotlin
    /** Ends the session: the turn being recorded is dropped, the reply stops, and the model is let go. */
    private suspend fun endSession() {
        try {
            listener.stop()
            endReply()
        } finally {
            // the session ends even when saving its reply fails or the step is cancelled at a join (F195)
            awaiting = false
            cancelOnStart = false
            try {
                events?.cancel()
                events = null
                session?.close()
                session = null
                val out = output
                output = null
                // a player cancelled but not yet ended may still be writing, and a track must not be released under a
                // write: it closes once the player has ended (at once when it has)
                reply?.player?.invokeOnCompletion { out?.close() } ?: out?.close()
                focus.release()
                captions?.close()
                captions = null
            } finally {
                // after the session is closed, so the model isn't closed under it; and even when a close throws (F195)
                held?.release()
                held = null
                holding?.cancel()
                holding = null
                _ui.update { it.copy(phase = VoiceStage.Idle, level = 0f, hearing = false) }
            }
        }
    }
```

- **The fix, part two.** `keep` launches an owner coroutine for the lease in the session's scope. `CoroutineStart.UNDISPATCHED` runs its body up to the first suspension even in a scope that is already cancelled, so its `finally` runs and releases the lease. Releasing twice is harmless, since `endSession` also cancels this job:

```kotlin
    /**
     * [lease] released when the session ends or [scope] does, even when no step is left to end it: one cancelled before
     * it starts never runs (F195). UNDISPATCHED runs its body even in a cancelled scope, here up to the first
     * suspension, so its `finally` runs.
     */
    private fun keep(lease: ModelHold): Job =
        scope.launch(start = CoroutineStart.UNDISPATCHED) {
            try {
                awaitCancellation()
            } finally {
                lease.release()
            }
        }
```

- **The four host tests**, in `VoiceConversationTest`: `theSessionEndsAndTheModelIsLetGoWhenTheScopeIsCancelledWhileLeavingTheScreen`, `theModelIsLetGoWhenTheScopeEndsBeforeAnyStepEndsTheSession`, `aReplyThatCantBeSavedAsTheSessionEndsStillLetsTheModelGo` and `aSessionTheServerEndsWhileItsReplyCantBeSavedStillMutesAndSaysWhy`. Each asserts `withTimeoutOrNull(2_000) { host.release() } == true`. The first one uses a single-thread actor of its own, so a task queued behind a step runs only once that step has suspended, and a latch that holds the scripted microphone's read at the point where the phone's would be mid-block.
- **In the app.** The scope is never cancelled, so only the exception path could happen there.

The code is in [`VoiceConversation.kt`](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/demo/app/src/main/kotlin/com/suhel/llamabro/demo/voice/VoiceConversation.kt) in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro).
