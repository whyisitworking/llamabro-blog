---
title: Screen readers saw the last row of Settings as a strip four pixels tall
description: One row of my app's Settings page slid under a bar that floats over the screen, and Android's accessibility check saw only the thin sliver left showing, with no name to read out. Why it happened, why another screen size would have hidden it, and how my tests now tell it apart from a real problem.
pubDate: 2026-12-11
updatedDate: 2026-12-13
type: note
tags: [testing, Android, Llama Bro]
sources:
  - docs/research/findings.md#f193
  - demo/app/src/androidTest/kotlin/com/suhel/llamabro/demo/testing/Accessibility.kt
derived:
  - { value: "189", from: "2344 - 2155" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself. It comes with a demo app, and I test that app's screens with checks Android provides for accessibility. A screen reader is the phone reading out what is on screen, for someone who cannot see it. The checks ask what the phone would tell a screen reader about each thing on the screen: how big it is, so it can be tapped, and what its name is, so it can be read out. One of these checks failed on a row that looked perfectly fine. (I wrote separately about [why each screen needs its own check](/blog/testing-each-part-of-an-app-for-tap-size-and-screen-readers-is-not-testing-the-s/); this note is about one failure.)

## What went wrong

A screen is made of tiny dots called pixels, and below I give positions in pixels counted down from the top of the screen.

The Settings page is a list you scroll. Its last row, About, runs from 2155 to 2344 pixels down. The app has a layout called Chat list, and in it a row of tabs floats over the bottom of the list. That bar covers 2130 to 2340 pixels. So most of About sits underneath the bar, and you see it by scrolling it up and out from under.

When the phone describes a row to a screen reader, it gives the row's size. Android apps draw their screens with a toolkit called Compose, and Compose counts only the part of a thing that nothing else covers. So the phone did not describe a row 189 pixels tall. It described a strip 996 pixels wide and 4 pixels tall, at 2340 pixels, with no name. That strip is the few pixels of the row that peek out below the bar.

To Android's check, a strip like that is too small to tap and has nothing to read out, so it failed on both counts. I have four tests that open Settings in the Chat list look, and all four failed. They ran on a Pixel 10 emulator: a pretend Pixel 10 running on my computer, with a screen 1080 by 2424 pixels. The check was judging the row by the sliver left showing.

## Why this slipped past the usual exception

A row half hidden at the edge of a scrolling list is normal: you scroll to see the rest. So Android's check has an exception for it and skips such a row, and my own tests have a similar exception. Both skip a row only when it touches the top or bottom edge of the list.

This strip ends 80 pixels above the bottom edge of the list. The bar does not sit at the edge of the list. It floats over the list, a little way up. So neither exception applied.

## Why it depends on the screen size

The failure needs a row to land under the bar so that only a few pixels of it show. Where the rows land depends on the size of the screen. On another screen size they land in different places, so the same test passes or fails by chance. On this one it failed. The cause was the Pixel 10 emulator's screen size, not a change in Android, and a different emulator could have hidden it.

I tested only this emulator, in the Chat list look.

## What my tests do now

My tests now ignore a "too small" or "no name" complaint about a thing in a scrolling list when its top or bottom edge lines up exactly with the edge of something that is not part of the list and is at least as wide. Here, the bar's bottom edge lines up exactly with the strip's top edge, along the strip's whole width. That is what gives it away.

The row itself is not excused. Scrolled out from under the bar, it is checked whole, as before.

If your own accessibility checks fail on a tiny strip with no name next to a floating bar, print where the phone says each thing on the screen sits and compare the positions. Two edges that line up exactly are the tell.

## The details, for engineers

The story above is complete without this section.

- Compose leaves out of a node's accessibility bounds the part another node covers. The About row is reported as 996 × 4 px at 2340 px, and the Accessibility Test Framework's (ATF's) touch-target and speakable-text checks flag it.
- ATF's own `isAgainstScrollableEdge` and the tests' own scroller-edge rule both miss it, since the sliver ends 80 px above the scroller's edge.
- The four `ShellTest` tests that open Settings in the Chat list layout failed on the Pixel 10 emulator (1080 × 2424 px, API 37) and passed with the new rule. The semantics tree printed at the failure showed both nodes' bounds.
- The rule: set aside a size or label result for a node in a scroller whose top or bottom edge lies on a node outside the scroller that spans its width. It lives in the demo app's accessibility test file, and [the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f193) has the measurements.

Here is the part that finds the bar:

```kotlin
val cut = element.boundsInScreen
val outside = reaching.takeLastWhile { it !== scroller }.toSet() // the scroller's ancestors hold it
return descendants(reaching.last()).any { other ->
    if (other in outside || generateSequence(other) { it.parentView }.any { it === scroller }) return@any false
    val bar = other.boundsInScreen
    (bar.bottom == cut.top || bar.top == cut.bottom) && bar.left <= cut.left && bar.right >= cut.right
}
```
