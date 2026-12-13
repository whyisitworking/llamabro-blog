---
title: Frosted-glass bars kept my phone's graphics chip busy for 8 of the 11 milliseconds it has to draw each picture, and the fix was fewer drawing steps
description: The chat screen in the Llama Bro demo app blurs whatever scrolls under its top and bottom bars, like frosted glass. On an expensive, top-of-the-range phone, drawing that used most of the time the phone has to draw each new picture on the screen. What I measured, what made it worse, and what made it cheap.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [Llama Bro, benchmarking, methodology]
sources:
  - README.md#supported-hardware
  - research/p2/opencl-speed/results.md
  - docs/research/findings.md#f183
  - docs/research/findings.md#f185
  - docs/research/findings.md#f186
  - docs/research/findings.md#f187
  - docs/research/findings.md#f212
  - docs/decisions.md#d148
  - docs/decisions.md#d153
  - docs/decisions.md#d154
  - docs/decisions.md#d241
derived:
  - { value: "24", from: "(6.77 - 5.13) / 6.77 * 100" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. Its demo app is a chat app, and I gave it a look borrowed from Apple's phones: the bars at the top and bottom of the screen are frosted glass. As a long chat scrolls underneath, the words blur and fade as they slide behind a bar.

It looks good. It also turned out to be expensive. My phone, a OnePlus 13, redraws its screen 90 times a second, so each new picture has 11.1 milliseconds (thousandths of a second) to be ready. With the glass on, scrolling a long chat kept the phone's graphics chip, the part that paints the picture, busy for 8 of those milliseconds in a typical picture. This post is about how I found that, the fix that made things worse, and the fixes that worked.

## The short version

- My test phone's screen redraws 90 times a second, so each picture has 11.1 milliseconds to be ready. Miss that, and the scrolling stutters.
- With the frosted-glass bars, the phone's graphics chip needed 8 milliseconds of that, on an expensive, top-of-the-range phone. A cheaper phone may have less room for it.
- The obvious saving made things worse. Splitting the work into more, smaller drawing steps made the typical picture faster and the stutter twice as common.
- What worked was blurring a smaller copy of the page, and letting each bar draw the glass of its own buttons instead of each button doing its own blur. Both cut the number of drawing steps, not just the amount being drawn.
- Phones that do not say they can handle it now get a lighter version of the glass.

## What a frame is, and what it costs

The screen redraws 90 times a second on this phone. Every redraw is a frame, and the phone has 11.1 ms (milliseconds) to get each one ready. If a frame is late, the screen shows the old picture for one more tick, and a person sees the scrolling hitch. Android calls a late frame janky.

Two parts of the phone share the work of every frame. The main processor, the phone's general-purpose chip, works out what has to be drawn and hands the graphics chip a list of instructions. The graphics chip then paints the picture. If either one runs over, the frame is late.

I measure this with the phone's own record of how long each frame took, and I do not look only at the average. I sort the frames from fastest to slowest and look at three points in the list. The typical frame is the one in the middle. The 90th percentile is the frame that nine in ten are faster than. The 99th percentile is the slow end: only one frame in a hundred is slower. A person notices the slow frames, so those matter most.

The glass is made of two parts. Under each bar, the page is blurred more strongly the closer it gets to the screen edge, so the blur has no visible edge. And each round button and panel on a bar is its own small lens that bends and tints the page behind it, the way Apple's Liquid Glass design does. Both are drawn by small programs that run on the graphics chip, every frame ([the design decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d148)). Each is drawn in steps: in one step the graphics chip paints a version of the page out of sight, and the next step takes that picture and changes it, by blurring it or bending it. Only the last result reaches the screen.

## The first number

I scrolled a long chat in the release version of the app, the one people install, with 40 swipes of 350 ms over about 80 seconds, and read the phone's frame record for it. That gave 3,516 frames. The graphics chip took 8 ms for the typical frame and 10 ms at the 99th percentile, against 11.1 ms available. 1.4% of frames were late, and every late one was late because of the graphics chip. One more was slow on the app's side ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f183)).

So the glass fit on this phone, with about 3 ms to spare. A phone with a slower graphics chip would likely not have 3 ms to spare, and I had no such phone to try.

## The saving that made it worse

The bars' blur also pulls red and blue slightly apart near the glass's edge, which gives it a faint coloured fringe. To do that, the blur's second step looked at each dot of the page three times. Moving that colour work into a third, small step of its own looked free, because the result on screen is the same either way.

The typical frame did get faster, from 8 ms to 7 ms. But the frames near 10 ms, close to the limit, doubled, from 51 to 116, and late frames went from 1.4% to 2.8%. My reading: every extra step makes the graphics chip paint a full-size picture of the page and then read it back, and that costs more in a slow frame than the work it saves. I did not pin the cause down further than that.

I put the colour work back where it was. The lesson was about measuring: the typical frame had got faster while the scrolling a person sees had got worse, and only the slow frames showed it.

## Blur a smaller copy

The next idea was to blur a copy of the page at half its width and half its height, so a quarter of the dots to blur, with the blur's strength and the colour fringe halved to match. Over the last tenth of the blur, the small copy fades into the sharp page, so there is no visible seam.

To test it, I used a copy of the app made for timing tests and had it flick quickly through a chat of 300 messages, 10 times each way. Android's timing tools say, for each frame, how early or late it was ready. The typical frame went from 2.6 ms early to 3.6 ms early. The 90th-percentile frame went from 2.5 ms late to 1.8 ms early. The slowest frame in a hundred went from 7.2 ms late to 0.1 ms early, just on time. The main processor's share of that slowest frame in a hundred went from 16.7 ms to 8.4 ms ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f185)).

One thing it did not fix. My timing tests also hold the chat screen to a limit on the main processor: in nine frames out of ten, it may spend at most 6 ms. That limit was still missed by 0.8 ms. The cause was the number of drawing steps, which the next test went after.

## Count the steps, not the dots

Each button and panel on a bar drew its lens in two steps: first a blur, then the bend. Each bar's own blur was two more. To see which part mattered, I turned off only the lens's blur step. The main processor's time for the 90th-percentile frame went from 6.76 to 5.91 ms, and that frame went from 1.8 ms early to 3.2 ms early. Every step costs the main processor a fixed amount of time to set up, however small the area it draws. So it is the number of steps that matters, not the number of dots ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f186)).

I tried to make each lens blur and bend in a single step. That worked for a light blur, up to about 4 dp (a dp is Android's unit of size on screen, roughly the same physical size on any phone). Past that the glass showed visible blocks. The single step got its blur by drawing a shrunken copy of the page, while Android's own blur shrinks the page by averaging neighbouring dots together, which keeps it smooth. Without that averaging, thin shapes turn blocky. So the lens kept its two steps.

What I did instead was let each bar draw the glass of its buttons and panels itself. The bar already blurs and bends its own strip of the page. So each button tells the bar its shape, and the bar's own two steps draw the glass for all of them, up to eight per bar. The button then draws only the bright line along its edge, its outline and what is on it. On the same 300-message flick, same phone, 10 runs each, one after the other: the main processor's time for the 90th-percentile frame went from 6.77 to 5.13 ms, about 24% less, with the blur kept. For the typical frame it went from 5.25 to 3.87 ms. The price is that the buttons come out a touch softer, because they are drawn from the bar's half-size copy, and the bar's stronger blur spreads a few dots into their edges ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f187)). Because of that softness, at first only the phones given the lighter glass (see the last section) drew their buttons this way, and the full glass kept each button's own lens ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d154)).

```sketch
kind: bars
alt: "Main processor time for the 90th-percentile frame while flicking through a chat of 300 messages: 6.77 ms with each button drawing its own glass, 5.13 ms when the bar draws it."
caption: Main processor time for the 90th-percentile frame, OnePlus 13, 90 redraws a second, the same app run both ways.
unit: ms
bars:
  - { label: Each button its own, value: 6.77, tone: soft }
  - { label: Drawn by the bar, value: 5.13, tone: warm }
```

## At 120 a second, the same lesson again

Later I set the phone to redraw 120 times a second, where a frame has 8.3 ms instead of 11.1. I also switched from scrolling to a reply appearing word by word, which redraws every piece of glass on every frame. The release version of the app then missed the target my timing tests set for it, that the 90th-percentile frame is ready on time: that frame was 2.9 ms late.

A recording of what the phone did during each frame showed that the app's own part of the work was on time: it missed only 7 of 1,347 frames. The hold-up came after that, in the drawing itself: frames were waiting in line for the graphics chip and for the part of the app that hands it its instructions. I then tried each part of the lighter glass on its own, on top of the full glass. Blurring a quarter-size copy under the bars instead of a half-size one: still 0.6 ms late. Dropping the buttons' own blur: 1.7 ms late. Letting the bar draw the buttons' glass: 1.3 ms early, and the main processor's time for the app's typical frame went from 10.6 ms to 6.6 ms. All the lighter options together did a little worse than that one change alone: 0.6 ms early. That fits what I had found before: the steps, not the dots, are the cost ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f212)).

So the bars draw their buttons' glass on every phone now, not only on the ones given the lighter glass. The buttons are a touch softer on every phone too, and I chose that over slower glass ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d241)).

## What a weaker phone gets

I have measured this on one phone, an expensive one. I do not know yet what a mid-priced phone does with it. Its graphics chip is the likelier limit. A pretend phone running on a computer cannot stand in for it, because the pretend phone paints with the computer's graphics chip, not a phone's.

Until I can test one, the glass comes in two strengths. Android 13 set a standard for phones that handle demanding video and media well, and a phone can report that it meets it. A phone that reports this, and is not short on memory, gets the full glass. Any other phone gets a lighter one: the bars' blur works on a copy a quarter of the size instead of half, and glass that is not on a bar, such as the button that jumps to the latest message, bends the page without blurring it first. That is a guess from one phone's numbers, based on what the phone says about itself, not on testing it ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d153)).

## The details, for engineers

The story above is complete without this section.

- **Phone and build.** OnePlus 13 (CPH2649, Snapdragon 8 Elite, Android 17, Skia on Vulkan). The first numbers are from the release build and `dumpsys gfxinfo`, reset before each run. The later ones are from the benchmark build with `ScrollBenchmark.flingAChatOf300Messages` and `StreamingBenchmark`, 10 iterations each, run back to back.
- **The first run.** 3,516 frames, 1.42% janky, GPU 50th, 90th, 95th and 99th percentile 8, 8, 9 and 10 ms. With the colour split in a third 3-sample pass: 3,030 frames, 2.77% janky, GPU 7, 7, 9 and 10 ms. Right after installing the app, while the phone was still preparing its programs, 3.2% janky. There is no run without the glass to subtract, so the 8 ms is the GPU's whole frame with the glass on.
- **Half-resolution blur.** The bars' progressive blur (24 dp, 25 taps in two runtime-shader passes) on a copy at half width and height, with radius and split halved. Frame overrun P50, P90, P99 from −2.6, 2.5, 7.2 ms to −3.6, −1.8, −0.1 ms. CPU frame time P90 8.2 to 6.8 ms. The chat's 6 ms CPU P90 budget was still 0.8 ms over.
- **One-pass lens.** Folding the blur into the lens shader over a 7 by 7 grid, with the page recorded up to 4 times smaller, shows blocks past about 4 dp of blur. A panel's blur is 10 to 12 dp. Android's blur shrinks with averaging and stays smooth.
- **Merged glass** (`GlassContainer`, up to eight `MergedShape`s per bar). CPU frame time P50, P90, P99 from 5.25, 6.77, 8.36 ms to 3.87, 5.13, 7.32 ms. Frame overrun P90 from −1.34 to −2.85 ms.
- **Tiers.** Full on `Build.VERSION.MEDIA_PERFORMANCE_CLASS` of 33 or more and not a low-memory phone. Light otherwise: the bars' blur on a quarter-size copy, and glass off the bars bends without its own blur pass. The chat's CPU budget went from 6 to 7 ms for the glass's share. Since the 120 Hz runs every bar running its blur shader (Android 13 and up) draws the glass on it, whatever the tier; `GlassTheme.merges` is gone.
- **120 Hz streaming.** A reply streaming at 60 tokens a second under the bars. The budget is frame overrun P90 at most 0 ms. 43% of frames were held in the buffer queue. Content capture by Android System Intelligence, about 1.7 ms of the main thread per frame, was ruled out: switching it off left the overrun at +2.9 ms. The Java heap held while streaming varied from 30 to 85 MB between runs of the same work, so I do not trust that reading.
- **Not measured.** The merged glass at 90 Hz, a mid-range phone, and streaming before the glass existed.

The demo app is on [the project page](/projects/llama-bro/), and the repo has the glass code in `FloatingFrame`.
