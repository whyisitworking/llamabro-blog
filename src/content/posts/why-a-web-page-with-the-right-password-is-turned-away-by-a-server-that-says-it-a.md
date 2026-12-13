---
title: Why a web page with the right password gets no answer from a server that says it accepts anything
description: Before a web page may send a question to a server somewhere else, the browser asks that server for permission. The free AI server my app is built on answers with a star that is meant to mean "anything", and browsers never read that star as covering the password. The server my app runs on a phone names the password instead, so the question gets through.
pubDate: 2026-12-18
type: note
tags: [Llama Bro, llama.cpp, security]
sources:
  - docs/research/findings.md#f203
  - docs/decisions.md#d215
  - sdk/README.md#serving-on-wi-fi
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, and a kit other app makers can build their own apps with. The kit can turn the phone into a small server: a program that waits for questions sent over Wi-Fi, from a laptop or a web page, and answers them with the AI model on the phone. The server can be locked with a password, and then every question has to carry it. This note is about a web page that sends the right password to another server, the one Llama Bro's is modelled on, and still gets no answer: the browser itself holds the question back. Llama Bro's server answers one thing differently, so that the question goes through.

## The browser asks permission first

Llama Bro is built on llama.cpp, the free, open-source program that runs the model. llama.cpp comes with a server of its own. In this note, "the original server" means that one.

Browsers have a safety rule. When a web page from one place, such as a website, wants to send a question to a server somewhere else, such as the phone, the browser first asks that server for permission. Its question is, in effect: "This page wants to send its question with these labels attached. Is that all right?" A label is a short line of extra information that travels with the question, like a note on an envelope. The password travels in one of them, a label called `Authorization`.

The server answers with the labels it accepts. If the password label is not among them, the browser never sends the question, and the page gets no answer.

## The original server answers with a star

The original server does not list the labels. It answers with a single star, the symbol `*`, which is meant to mean "any label at all".

Browsers do not read the star that way for the password. MDN, a website most web developers use as their guide to how browsers behave, says the star never covers `Authorization`: the password label always has to be named. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f203) quotes it.

So the page has the right password, the server meant to say yes to everything, and the browser still holds the question back. I have not tried this in a browser myself. I am going by what MDN says browsers do, and by what the original server's own code sends.

## What Llama Bro's server does instead

Llama Bro's server answers with a short list of the labels it accepts, each named in full, and `Authorization` is on it. So the browser sends the question, password and all. On purpose, this is the one way its answer to the browser's permission question differs from the original server's; [the decision record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d215) has the rest.

Whether web pages from other places may use the server at all is up to the person who builds the app with the kit. Unless they switch it on, the server refuses every question from such a page. The original server can be set up to refuse them too.

## The details, for engineers

The story above is complete without this section.

The setting is `cors = Cors.Any` in the server's configuration. Under it, the preflight (the browser's permission question above) lists `Authorization`, `x-api-key`, `anthropic-version` and `Content-Type` as the allowed request headers, where upstream sends `Access-Control-Allow-Headers: *` together with `Access-Control-Allow-Credentials: true`. That pairing fails for a second reason too: in a request with credentials, MDN says the `*` is read as the literal header name `*`, with no wildcard meaning at all. Under the default, `Cors.None`, a request from another origin gets a 403, as llama-server's `--cors localhost` does. The finding rests on MDN's page for `Access-Control-Allow-Headers`, read on 2026-11-28, and on upstream's `common/common.h` (the `*` and credentials defaults) and `tools/server/server-http.cpp` (its preflight). I did not test it in a browser.

One consequence: browsers cache a preflight, and Llama Bro no longer sends the one-day cache that the Ktor CORS plugin used to add, so they ask more often, as they do against the original. Why I keep the server so close to the original, and the other places I did not, is in [an earlier post](/blog/why-my-phone-answers-other-devices-exactly-as-the-original-program-would-not-bet/). How I check that the rest of the server answers like the original is in [another post](/blog/does-the-phone-app-answer-exactly-like-the-original-program/).
