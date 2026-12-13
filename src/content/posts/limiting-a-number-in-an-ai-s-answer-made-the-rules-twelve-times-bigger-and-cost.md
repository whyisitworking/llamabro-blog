---
title: Telling an AI which numbers it may write made its rules twelve times longer and cost under a millisecond
description: An app can make an AI answer by filling in boxes, like a form, and can say which numbers each box allows. That made the AI's rules about twelve times longer, but the extra wait was too small to notice. A rule for the shape of a piece of text can be skipped without the app being told.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: note
tags: [llama.cpp, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f158
  - docs/decisions.md#d88
  - sdk/README.md#typed-output-and-tools
derived:
  - { value: "12", from: "2289 / 190" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, and the kit other apps can use to do the same. An app that uses it can ask the AI to answer by filling in boxes, like a form: a star rating from 1 to 5, say, and a few words of reason. Then the app can read the answer without guessing. Behind the scenes, llama.cpp, the free, open-source program that runs the model, holds the AI to that form with a written list of rules.

This post is about one extra rule: that a number the AI writes must be small enough for the app to keep. It made the list of rules about twelve times longer, and it added less waiting than anyone could notice.

## Why the limit is needed

An app stores each number in a space of a fixed size. The most common kind holds numbers up to about two billion, which is ten digits. Without the limit, the AI is allowed to write a number of up to 16 digits. If it does, the app cannot store it and rejects the whole answer, and you find out only when it fails. With the limit, the AI cannot write such a number in the first place. I made the limit the default in Llama Bro's kit.

## What it costs

The list of rules is stored as text. For one number box it grows from 190 to 2,289 letters, about 12 times as long. (Each letter takes one byte, the unit the chart uses.) For a form with one text box and four number boxes it grows from 564 to 9,215.

```sketch
kind: bars
alt: The rules for one whole-number field are 190 bytes without limits and 2,289 bytes with them.
caption: One whole-number field, measured on my computer.
unit: bytes
bars:
  - { label: Without limits, value: 190, tone: soft }
  - { label: With limits, value: 2289, tone: warm }
```

A longer list would only matter if it made you wait longer for the answer, and it barely does. Before each answer, getting the rules ready took under a thousandth of a second, even for the largest form I tried, though a noisier run took 1.4 thousandths. While the AI writes, each check of its next piece of a word takes up to two millionths of a second longer. Even the slowest checks, which happen now and then, take about a hundredth of a second.

I timed this on my computer, with only the model's word list loaded and no model running, not on a phone.

## A rule that is skipped without a word

An app can also say what a piece of text must look like, such as "three letters, then a dash". It writes this in a shorthand that programmers use, and llama.cpp understands only part of that shorthand. If the app uses a part llama.cpp does not understand, the AI may write any text at all in that box, and the app is not told. The only sign is a line in llama.cpp's log, a running record that usually only developers read. A rule that is simply written wrong, such as one with a bracket opened and never closed, is different: the app gets an error instead of an answer.

## The details, for engineers

The story above is complete without this section.

Size is measured in bytes of GBNF grammar text, on the host, with LFM3-1.7B's vocabulary loaded vocab-only and no inference. Timings, also on the host, in two runs:

- **Grammar setup**, once per request: under 1 ms. For the largest form, 0.06 ms unbounded and 0.73 ms bounded; a noisier run gave 1.4 ms.
- **Per-token accept**: about 1.8 microseconds unbounded, 3.3 to 3.8 microseconds bounded.
- **Full-vocabulary apply**, the rare path where the sampled token fails the grammar and llama.cpp re-filters the whole vocabulary: 5.8 to 6.0 ms unbounded, 9.1 to 10.5 ms bounded.

I did not measure it on a phone. I would expect a phone to be a few times slower, which would still be small. [The decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d88) has why the bound is the default.

Whole numbers: `Byte`, `Short` and `Int` get their Kotlin range by default, combined with any `@LbRange`. With `Short` bounds instead, the string-and-four-numbers form comes to 2,607 bytes, and with `Byte` bounds to 1,087. A `Long` gets only its `@LbRange`: its type's bounds are int64's limits, which llama.cpp treats as no limit, since its integer rule already stops at 16 digits. Twelve `Int` fields and a list of `{x, y}` pairs went from 1,175 to 31,612 bytes. The harness linked the host's `libllama-common` and `libllama`, fed bound and unbound documents token by token through upstream's `json_schema_to_grammar` and grammar sampler, and was not kept. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f158) has the rest.

The unsupported patterns are an unanchored one, `\d`, `\w`, `\p{…}`, lookarounds and POSIX classes. In llama-server a malformed pattern returns 400 `invalid_request_error`; in the SDK it fails with `InvalidRequest`. Write `[0-9]` for `\d`, and test a pattern against a real model.

```kotlin
@Serializable
data class Review(
    val reasoning: String,
    @LbRange(min = 1, max = 5) val stars: Int,
    @LbDescription("At most three") @LbItems(max = 3) val tags: List<String> = emptyList(),
)
```
