---
title: An AI model's download should carry the settings its makers recommend, and mine did not
description: A model's makers say which settings suit it best, such as how adventurous it should be in picking its next word, but the file you download often leaves them out. Then every app has to keep its own list, and I think the people who publish the files should fix that.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [Llama Bro, sampling, defaults, GGUF]
sources:
  - docs/research/findings.md#f17
  - docs/research/findings.md#f16
  - docs/research/findings.md#f146
  - docs/research/findings.md#f113
  - docs/decisions.md#d18
  - docs/decisions.md#d60
  - docs/decisions.md#d79
  - demo/app/src/main/kotlin/com/suhel/llamabro/demo/models/Catalog.kt
derived: []
asides: []
---

The people who publish the file you download to run an AI model should put the model's recommended settings, the ones that shape how it picks its words, inside that file. The program that runs the model could then read them and use them, and no app would have to supply them. The file I checked has none. It is for Qwen3.5 4B, one of the AI models you can download and run on a phone; "4B" means it is made of about four billion numbers. Because its file has no settings, every app that runs it has to carry its own list.

[Llama Bro](/projects/llama-bro/) is my project for running AI models on an Android phone itself, with nothing sent over the internet. It is both my own app and a kit that other apps can be built with. This post is about one small part of it: how a model behaves before you have touched any setting.

## What the settings are

When a model writes a reply, it does not always take its single most likely next word. A few dials decide how adventurous it is. One, called temperature, makes the choice more varied when it is higher and more predictable when it is lower. At 0 the model always takes its most likely word; the values in this post sit between 0.7 and 1. Another, called presence penalty, nudges the model away from words it has already used, which helps against repeating itself. At 0 there is no nudge at all, and larger numbers nudge harder. A model's makers test it and say which values suit it. Qwen3.5 4B's own page lists them, with one set for when it thinks a problem through before answering and a different set for when it answers straight away.

## The file can carry them, and the program uses them

A model is one large file. Besides the numbers the model is made of, the file holds a set of labelled entries about itself, the way a photo carries the date it was taken. Each entry is a label and a value. One family of labels is set aside for recommended settings.

The program that runs the model is llama.cpp, a free, open-source program that Llama Bro is built on. llama.cpp knows these labels. When it opens a file that has them, it starts from those values, unless the app has chosen a value of its own. [My notes on this are here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f17).

That is the design I would want. The person who prepares the file writes the settings once, and every app gets them. Llama Bro's kit for other apps follows that design. It starts from the file's values. Where the file has none, it uses the general-purpose values of llama-server, a ready-made program that comes with llama.cpp. The kit has no settings written in for any particular model.

## Mine had none

I read the entries in the copy of Qwen3.5 4B published by Unsloth, a group that prepares models for programs like llama.cpp. The file has 48 labelled entries. Not one of them is a recommended setting. The values exist, written on the model's page, but they are not in the file.

That was not a one-off. I also looked on Hugging Face, the website where most open models are shared, to see how often a program could read these values without a person copying them from a page. There are two places a program could find them. One is inside the model file itself, as above. The other is a separate small settings file that some makers publish alongside their model.

- Of six other models, four had that separate settings file with the values in it, and two had no values there.
- Qwen3.5 4B has no separate settings file either, so its values are only in the text of its page.
- I also checked three popular model files of the same single-file kind Llama Bro runs. One carries the values inside the file, and it is set to always take the most likely word. The other two carry none.

That is a small sample, read on 15 November 2026, and I would not work out a rate from it. It was enough to show I could not count on a file having the values. [The full record is here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f146).

## What that costs an app

Without the values, a model runs on llama-server's general-purpose ones. Those are a temperature of 0.8 and a choice among the 40 most likely words, with no presence penalty. They are not what the Qwen3.5 page asks for. For thinking before answering, it asks for a temperature of 1 and a presence penalty of 1.5. For answering straight away, it asks for a temperature of 0.7 and the same penalty.

So the Llama Bro app keeps a catalog, a list built into the app. For each model the app suggests, the catalog holds the values from the model's page, with one set for each way of answering where the page gives two. Every model starts from them. A person can change them for one model or for one chat, and a button puts them back. [The decision is written up here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d60).

If a setting has no value from the catalog and none from the person, the app does not fill one in. It leaves that setting for llama.cpp to decide, so a model file that does carry its own value still gets to use it.

I built this after the smallest model the app suggests, Qwen3.5 0.8B, got stuck. I asked it, on a OnePlus 13 phone, to count the letter R in "strawberry". It finished once in four tries. On the other three, its answer kept going round in circles, saying the same things again, until I pressed Stop. In the same chat, one answer had gone on like that for more than ten minutes. The app had no limit on a reply's length and nothing to discourage repeating. The model's page recommends the presence penalty, and warns that this size gets stuck repeating more than the larger ones do. So I added both: the page's penalty, and a length limit that ends a reply by itself instead of waiting for Stop. My records do not measure the two apart, so I cannot say how much of the change is the penalty's doing and how much is the limit's. [The loop is written up here](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f113), and [the story of it is in an earlier post](/blog/the-smallest-model-on-my-phone-kept-repeating-its-answer-until-i-pressed-stop/).

The catalog works, but I have to keep it right by hand, and it covers only the models the app suggests. Any other model gets whatever its file or llama-server provides.

## The objection

The fair objection is that a file is the wrong place for this. Qwen3.5's page gives two sets of values, one for thinking first and one for answering straight away, and one set in a file cannot say "it depends". I have not checked whether the labelled entries can hold two sets. The separate settings file on Hugging Face holds one.

There is also a risk in the other direction. A file's values are what llama.cpp uses when it opens the file, and they can differ from what the original model's page says. One file I read is set to take the most likely word every time. An app that replaced the file's values with the page's would undo a choice the file's author made. So Llama Bro's kit for other apps can [show an app both sets, the file's and the ones in the original model's separate settings file, each marked with where it came from](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d79), and leaves the app to choose.

I think both points argue for a better file, not for no values in it. Even one set would beat none, and a person who wants the other way of answering can still change it.

## What I did not test

I did not test whether the settings change how good the answers are. I also looked at one model's file in detail and a handful more on Hugging Face, so I do not know how common the missing values are across the files people actually download.

I do know what the missing values cost me: a catalog to maintain for every model the app suggests, and a gap for every model it does not. The program that opens the file already knows what to do with the values. The files only have to say them.
