---
title: Why my phone answers questions from other devices exactly as the original program would, not better
description: Llama Bro can let other devices on the same Wi-Fi send questions to the AI model on a phone. I made it answer exactly as the well-known free program it is built on does, and here is why that beats making it better, and the few places I broke the rule.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [methodology, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f189
  - docs/research/findings.md#f201
  - docs/decisions.md#d165
  - docs/decisions.md#d205
  - README.md#server
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app for running AI models on an Android phone itself, with nothing sent over the internet, and the kit other apps can use to do the same. One part of it lets other devices on the same Wi-Fi use the AI model on the phone: they send it a question, and the phone sends the answer back. A program that waits for questions like that and answers them is called a server.

Llama Bro is built on llama.cpp, the free, open-source program that does the work of running the model. llama.cpp comes with a server of its own, called llama-server, and many programs already know how to talk to it. I built the phone's server to answer exactly as llama-server does. My claim is that an exact copy is worth more than a server that does the same job a little better.

I have written about two neighbouring questions before: how I checked that the app's own copy of llama.cpp [answers the same as the real one](/blog/does-the-phone-app-answer-exactly-like-the-original-program/), and why I [reused that code instead of rewriting it](/blog/why-i-reused-a-finished-program-s-code-instead-of-writing-my-own/). This post is about something else: the part that other devices talk to over Wi-Fi, and why I chose to make it match the original even where I could have made it better.

## What an exact copy gets you

Programs that send questions to an AI and read the answers are often built with ready-made pieces of code that OpenAI and Anthropic, the companies behind ChatGPT and Claude, publish for developers, so that nobody has to write that part from scratch. Those pieces of code are called libraries. A developer can tell one of them to send its questions to a different address, such as llama-server's, and it works. The less a new server differs from the original, the fewer of those programs break when they are pointed at it.

I tested that directly. A request is one message a program sends a server, such as a question for the model. I sent the same 27 requests to the original llama-server and to Llama Bro's server, both running the same model, and compared what came back. All 27 matched. Each reply starts with a short code that says whether the request worked, and those codes matched, and so did every word of each answer. The only parts I set aside were the ones a server makes up fresh for every reply: a random label that names it, and how long it took.

I did the same with 5 requests of a second kind, the kind search tools use. Instead of an answer, it turns a piece of text into a list of numbers, so that pieces of text with similar meanings get similar numbers. That needs a model made for the job, so I used one. All 5 matched.

Then I used the official OpenAI library and the official Anthropic library, the way a developer would. Each one asked for an answer twice: once waiting for the whole answer to arrive, and once taking it as it was written, a few words at a time. Every one of those worked. When I gave each library the wrong key, the password a program sends to be let in, each gave its own "not allowed" error, the way it would against the real service ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f189)).

That is the first reason. Someone with a program that already works with llama-server can try mine by changing the address it sends to, and for the requests I tested, nothing else. The exception is a program that sends pictures in one particular way; I come back to it below.

## Why not make it better

The second reason is about me, not about them. If my server answered a little differently on purpose, I could not use that test. Every difference would be a question to judge: is this one an improvement, or a mistake? With an exact copy the question is one a computer can answer: did the two replies match?

That matters most when llama.cpp itself changes. It is updated often, and I will want its new versions. My server passes on what llama.cpp answers and adds nothing of its own. I already check, separately, that the app's copy of llama.cpp gives the same answers as the real one, in the post linked above. So if an upgrade still passes that check, the server's answers have not changed either, and the same 27 requests will confirm it. If one of them stops matching, I know exactly where to look.

The same habit shows up in smaller places. When the original turns a request down, that short code at the top of the reply says why: one code for "not found", one for "not permitted", one for "wrong key". A program can read it and decide what to do next. My server used to answer all three with the general code for "bad request". I changed it so each gets the original's code ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d205)).

Then I looked at whether the old way had ever mattered. It had not: in the version of llama.cpp I use, none of those three refusals can reach a program talking to my server (the reasons are at the end). So the old way changed no reply anyone could get, and the fix changes none today ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f201)). I made it anyway, so the server stays faithful if a later version of llama.cpp starts refusing requests that way in a part my server does offer.

## Where I broke the rule

An exact copy is not an absolute one. I made a few deliberate differences, and the reason for each is written down ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d165)).

The reason is that a server on a phone is not a server in a data centre, a building full of computers that a company runs. With the original, a program asking about a picture does not have to send the picture. It can give a web address to fetch it from, or the name of a file already on the machine. On a phone, that would let any device on the Wi-Fi make the phone open pictures from its other chats, or make the phone fetch pages from addresses on the home network. So Llama Bro's server refuses both. The picture itself has to be sent along with the question.

There are two smaller differences. A request bigger than 32 MiB, a little more than 32 megabytes, is turned away, so another device cannot make the phone hold more than that in its memory. And a request so garbled that it cannot be read at all gets an error message in my server's own words, not the original's, though with the same code. That one follows from the picture check: to look for pictures, my server has to open and read every request itself before llama.cpp sees it, so it is the one that notices the garbling.

Those differences cost something. A program that gives a picture by its web address has to change, and send the picture itself. That is a real cost, and I chose it.

The garbled request shows how I keep the rule honest. It is the one case where the two servers say different words, so it is left out of the 27 and tried once by hand. Each of the 27 has to match exactly, with no exceptions hidden among them.

## The strongest objection

The objection is that copying a server means copying its faults. If the original has a strange habit, the copy inherits it, and a copy that never improves on anything is just a copy.

I accept most of this. The copy does inherit the original's habits, and I would rather inherit them knowingly than fix them on a guess about what other programs expect. The place I do break away is the place where the phone's situation is different, where being exact would be unsafe, not merely imperfect. That is the line: a difference needs a reason that comes from running on a phone, and it goes in writing next to the test that leaves it out.

## What this does not show

This is one set of requests, run on a Mac, with one chat model and one model for the search kind. The comparison set aside the random labels and the timings that the servers make up for each reply, and it did not compare some extra information sent along with each reply (described at the end). It says nothing about every request a program could send. It shows that for these, a person using the official libraries would not see a difference.

The server is part of the [Llama Bro repo](https://github.com/whyisitworking/llama-bro), and the check that compares it with the original runs from the same place.

## The details, for engineers

Everything above is the whole argument. This section is the exact terms, for anyone who wants to check the work.

- The 27 requests were run against upstream `llama-server` and `LlamaBroServer` with Qwen3.5 4B Q4_K_M; the 5 embeddings requests with bge-small-f16. What is compared is status and body. Generated ids (chat, response, message and `tool_use` ids) and timings are masked. Headers are not compared; the module tests cover content types.
- The clients were the official `openai` 3.59.0 and `anthropic` 2.14.0 Python SDKs, each making a whole and a streamed call with a key. A wrong key raised each SDK's own `AuthenticationError` (401). Run on a Mac, 2026-11-26.
- The three refusals are `not_found_error` (404), `permission_error` (403) and `authentication_error` (401). The server used to fold them into 400. At the pinned llama.cpp, the first two are raised only on routes the SDK does not serve (router mode, resumable streams, the tools runtime), and `authentication_error` only by llama-server's own API-key check, which Llama Bro's server does in Kotlin with its own key.
- Media must be a `data:` URL or raw base64; anything else is a 400 in `invalid_request_error` shape. A body over `maxBodyBytes` (32 MiB by default) gets a 413. A body that is not valid JSON gets the server's own 400 message, with upstream's status and error type; that request is the one left out of the compared set.
