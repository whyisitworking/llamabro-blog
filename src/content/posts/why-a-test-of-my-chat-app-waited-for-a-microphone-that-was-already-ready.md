---
title: Why a test of my chat app waited for a microphone that was already ready
description: An automatic test of the Llama Bro demo app sometimes gave up waiting for the microphone, long after it was ready. The app had saved an out-of-date copy of what the screen should show and kept handing it back. A small experiment counted how often that happens, and the fix was to stop saving the copy.
pubDate: 2026-12-08
updatedDate: 2026-12-13
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f182
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, and it comes with a demo chat app. Alongside the app are automatic tests: small programs that run the app's code without a person and check that it does what it should. One of them waits for the chat's code to report that the microphone is ready. Sometimes it waited, gave up and failed, although the app had known for a long time that the microphone was ready. The test was being handed an out-of-date answer.

## What was going on

The bar at the bottom of the chat, where you type, shows a few things at once, including whether the microphone is ready. The app works out what the bar should show from a few facts it keeps track of, such as the text typed so far and what the microphone is doing.

To save effort, the app used a feature of the toolkit its screens are built with, Google's Jetpack Compose. The feature works the answer out once, saves it, and hands back the saved copy until one of those facts changes. Only then does it work the answer out again.

A program can do several jobs at the same moment. Each one runs on its own line of work, called a thread. In the demo app, news about the microphone arrived on whichever thread happened to bring it, and the test asked what the bar showed from a thread of its own. So one line of work was changing the facts while another was reading the answer.

When that happens, the saved copy can go out of date for good. The feature asks itself "has anything changed since I worked this out?", and in this situation it can wrongly get the answer no. It then keeps handing back the old copy until some later change happens to clear it. Grouping several changes into one update, which the toolkit also offers, did not help. The engineers' section below says why.

## How often

I wrote a small experiment that runs on a computer, not a phone, and does the same thing on purpose: one thread keeps changing a fact while another keeps asking for the saved answer. In each of 2,000 rounds, the first thread sets the fact to 1, then 2, and so on up to 20, while the second asks for the answer 200 times. At the end of the round, I check whether the answer matches the last number set.

| How the answer was got | Rounds that ended with an out-of-date answer, of 2,000 |
| --- | --: |
| Saved copy, changes made one by one | 168 to 451 |
| Saved copy, changes grouped into one update | 660 to 746 |
| Worked out afresh every time it was asked | 0 |

The project's notes give each count as a range, not a single figure. Grouping the changes made it worse, not better. Only the version that saves nothing was never wrong.

## The fix

I stopped saving the answer. The demo now works out what the message bar shows each time it is asked, with nothing stored in between. An answer worked out every time cannot go out of date, because there is no old copy to hand back.

The rule I took from it: save a worked-out answer like this only when the changes and the reading happen on the same thread.

## What this does not show

On a phone, the app changes these facts and reads the answer on the same thread, the one that runs its screen, so the app itself was never seen to fail this way. The failure turned up only in the tests, where the test reads from its own thread while the app's news arrives on others, and only when the computer running them was busy. It is one experiment, and I traced it to the code of one version of the toolkit, not every version.

## The details, for engineers

Everything above is the whole story. This section names the parts, for anyone who wants to check the work.

- **The helper.** The saved answer was a `derivedStateOf`: the demo's `ChatViewModel.composerState`, worked out from its `barInputs`. Those inputs are written from whichever thread the engine's flows emit on. `ChatViewModelTest` (Main unconfined) read it from the test thread.
- **Why the check says nothing changed.** Outside composition, two writes in a row to a snapshot state in the global snapshot reuse one state record in place, so its identity and snapshot id do not change. A `derivedStateOf` that recomputes on another thread between them caches the first value under a hash that still matches, and returns it until a later write lands in a new global snapshot.
- **Grouped changes.** Writing through `Snapshot.withMutableSnapshot` does not help: the derived state can record the new snapshot id against a result computed from the old values.
- **The experiment.** A JVM probe: 2,000 rounds, one thread writes 1 to 20, another reads 200 times, then the final value is checked. The third row of the table is a plain `State` whose `value` reads the inputs on each read.
- **The code traced.** `DerivedSnapshotState.ResultRecord.isValid` and `readableHash`, and `writableRecord` (which reuses the record when `readData.snapshotId == snapshot.snapshotId`), in compose-runtime 1.12.1.
- **The rule.** A view model's `derivedStateOf` is only for state written and read on one thread.

[The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f182) is in the project's findings.
