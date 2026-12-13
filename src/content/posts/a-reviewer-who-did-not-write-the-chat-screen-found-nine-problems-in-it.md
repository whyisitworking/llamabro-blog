---
title: A reviewer who did not write the chat screen found nine problems in it
description: Opening a chat in the Llama Bro demo app started work that never stopped, one unreadable photo closed the whole app, and a message could vanish. A reviewer who had no part in writing the screen found nine problems in it. What they were, how each was fixed, and the one rule that came out of it.
pubDate: 2026-12-06
type: breakdown
tags: [testing, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f103
  - docs/research/findings.md#f101
  - demo/app/src/test/kotlin/com/suhel/llamabro/demo/chat/ChatEngineTest.kt
derived: []
asides: []
updatedDate: 2026-12-13
---

[Llama Bro](/projects/llama-bro/) lets you run an AI model, the kind of program behind a chatbot, on an Android phone, with nothing sent over the internet. It comes with a sample app anyone can install, and the heart of that app is its chat screen: you type a question, or add a photo, and the AI answers on the phone.

The chat screen worked. You could open a chat, send a message and read the answer. Then a reviewer who had taken no part in writing it read through its code, the written instructions the app is made from, and found nine problems, each one confirmed there. Some were small. Some were not: every chat you opened left work running that never stopped, a photo the phone could not read closed the whole app, and a message could be lost without a word.

This post is about those nine, how each was fixed, and the rule that came out of it.

## The short version

- Opening a chat started about six jobs running out of sight. Leaving the chat did not stop them, so they piled up with every chat you opened.
- A photo the app could not read closed the whole app.
- A message with a picture, sent to an AI that cannot see pictures, was lost, and the picture files the app had saved for it were left behind on the phone.
- There were six smaller faults, from a shared answer that named the wrong AI to a "Retry" button that added a second answer under a failed one.
- Some of the app's own tests could never fail, so they had been passing without checking anything.
- All of it was fixed. Each fix has a test that fails if the fix is taken out.
- The rule: whatever a screen starts, it stops when you leave it.

## The three that hurt

**Work that never stopped.** An app does many things at once, each as a small job running out of sight. A job can belong to one screen, so it ends when you leave that screen, or to the app itself, so it runs until the app is closed. Each time you opened a chat, the app started about six jobs for it, and made them belong to the app, not to the chat. You left the chat, and its jobs kept running. One of them kept watching the chat's messages as saved on the phone. Another kept handing messages that were waiting for an answer on to the AI. Every chat you opened added another set.

There was a second effect. If the same chat was opened twice, both sets of jobs were running at once, and both could pick up the same waiting message, so it could be answered twice.

You would not see this on the screen. The answers looked right. The work was piling up behind it, for chats you were no longer looking at.

**A photo that closed the app.** If you added a photo the app could not open and read, the error went unhandled. Nothing in the app was ready for it, so the app closed in the middle of the chat. Not just the one message: the whole app.

**A message that disappeared.** When you press send, the app empties the box where you typed. It did that before it had heard whether the AI would take the message. If the message carried a picture and the AI could not see pictures, the answer was no. By then the message was gone from the box, and the picture files the app had saved for it were never deleted.

## The six smaller ones

Each of these is a thing you could see or tap.

1. After you switched the chat to a different look, the screen kept showing messages drawn in the old one.
2. When you edited a message and added photos, the new photos were dropped.
3. Tapping the AI you were already using put a "Switched to" note into the chat and stopped the answer it was writing, though nothing had switched.
4. "Retry" put a second answer under one that had failed, and a note about a limit stayed on screen.
5. When you share an answer, the app makes a small picture of it, a card, to send. The card named the AI chosen at that moment, not the one that had written the answer.
6. If making that card failed, the app closed. And the app deleted the previous card straight away, while another app might still have been opening it.

## Tests that could not fail

A test is a small program that uses a part of the app and checks that it did the right thing. It passes or it fails. The review found tests that were no use. One checked for a thin line the screen draws while the AI gets ready to answer. That line is always part of the screen, so the test passed whether or not anything worked. Another, a photo test, never looked at the small preview of the photo, which is the thing a photo test ought to look at.

A test that cannot fail does harm that a missing test does not. A missing test leaves a gap you know about. A test that cannot fail leaves a gap marked as checked. I wrote about the same trap in [a test you have never seen fail is not a test](/blog/a-test-you-have-never-seen-fail-is-not-a-test/).

## Why they were missed

The record of this review does not say why they were missed, so I will not offer a reason. What it does show is that a reader with no part in writing the screen found all nine, and that the fix for each came with a test that fails without it. That test is how a fix can be shown to be real: take the fix out, and the test fails.

## The rule that came out of it

The cause of the worst problem was simple: the screen started jobs and nothing was in charge of stopping them. Now every open chat has its own set of jobs and a way to stop them all, and the screen stops them when you leave. Leaving a chat while an answer is being written stops the answer, and the answer is saved as stopped.

The rule is written down for the next two parts of the app, which were still to be built: whatever a screen starts, it stops when you leave it.

The send button changed too. It now finds out whether the message was taken, and the box is only emptied when the answer is yes.

One thing was not changed: the "Get more models" button still opens the library, the app's page of AI models, and not the page it was meant to open. That page belongs to the next stage of work, so it was left.

## The accessibility tests found more

Accessibility checks test whether a screen works for everyone: for example, that each thing you press is big enough to hit with a finger, and that a screen reader, the phone feature that reads the screen aloud for people who cannot see it, has a name to read for each button. A separate run of tests on the same screen, with these checks turned on, found a different kind of fault. The parts of the screen, such as message bubbles, had each been tested alone. When the whole screen was tested, 12 of 31 tests failed on the first run, and all 31 passed on the last ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f101)).

- The area you press and hold on a message was only as tall as the text, 37 to 40 dp (a dp is a unit of screen size on Android). The area is now 48 dp tall, and nothing on the screen moved.
- Some screens open a panel that slides up from the bottom, with a small bar at its top that you drag. That bar had no name for a screen reader to read. It has one now.

Making the drag bar big enough to press made every panel 24 dp taller than in the mockups, the drawings of how the screens should look. The tests compare the app against saved pictures of its screens, and 15 of those pictures had to be taken again. Two other ways of doing it kept the panels the size of the mockups, and both failed the check, one of them only when the first row in a panel could be tapped.

The same tests also found a real bug. While an answer was being written, the screen also drew an empty row next to it that you could tap. It was the place the app saves for that answer until it is finished, drawn on screen by mistake. It no longer is.

The record's lesson: a part of the screen that passes its own tests can fail once it is placed in a real list of messages, or inside a panel. Each screen that uses a part in a new way needs its own check.

## The details, for engineers

Everything above is the whole story. This section has the names, for anyone who wants to look for the same faults in their own app.

- **The review.** It covered commit cba016d, by a reader with no part in writing it, and every fault was confirmed in the code. The fixes are in the follow-up commit ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f103)).
- **The leak.** Every `ChatEngine.open` started about six coroutines in the app-wide scope. Each chat opened leaked a database observer and a pump. Two handles on one chat could answer one held message twice.
- **The crash.** A photo that could not be decoded threw in `viewModelScope` and killed the process.
- **The lost message.** `send` cleared the draft before the engine said yes.
- **The fix.** Every handle has its own scope and a `close()`, which `ChatViewModel.onCleared` calls. `send` is now `suspend` and returns whether the message was taken.
- **The tests.** `ChatEngineTest` has `closingAHandleStopsItsReplyAndItsObservers`, `sendSaysWhetherItWasTaken` and `picturesToAModelThatCantSeeAreRefusedWithTheLine`. `ChatViewModelTest` has nine new tests and `ChatScreenTest` five.
- **The accessibility checks.** `enableAccessibilityChecks()` on the whole screen found the 37 to 40 dp press areas on `UserBubble`, `ModelBubble` and `OpenReply`, and the unlabelled sheet handle. On the OnePlus 13 the system zooms an activity open for about a second, and a check made then reads every button at about three quarters of its size. The tests wait for the window to settle (`ChatScreenTest.settleWindow`). The ghost row is covered by `ChatItemsTest.theReplyBeingWrittenIsNotAStoredRow`.

This is the test that holds the main fix in place, copied from the repo:

```kotlin
    @Test fun closingAHandleStopsItsReplyAndItsObservers() =
        runBlocking {
            streamer = { _, _, _, _ ->
                flow {
                    emit(ChatEvent.ContentDelta("writing"))
                    awaitCancellation()
                }
            }
            val chat = newChat()
            chat.send("go")
            eventually("streaming") { chat.streaming.value != null }
            chat.close()
            eventually(
                "saved as stopped",
            ) { chats.messages(chat.chatId.value).first().any { it.state == MessageState.Stopped } }
        }
```

The code is in the [Llama Bro repo](https://github.com/whyisitworking/llama-bro), and the demo app can be installed from the same page.
