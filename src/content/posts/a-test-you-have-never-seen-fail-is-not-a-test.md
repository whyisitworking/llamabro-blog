---
title: A test you have never seen fail is not a test
description: Twice on my phone AI project, an automatic check on my code showed the green tick that means "all fine", and the tick meant nothing. A third I trusted only after breaking my code on purpose to watch it fail. What each one checked, and the habit I took from them.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: opinion
tags: [testing, methodology, Llama Bro]
sources:
  - docs/research/findings.md#f52
  - docs/research/findings.md#f53
  - docs/research/findings.md#f31
derived: []
asides: []
---

[Llama Bro](/projects/llama-bro/) lets a phone app run an AI model (the part of a chatbot that writes its answers) on the phone itself, with no internet needed, much as the app LM Studio does on a computer. To build it I wrote a lot of automatic tests: small programs that check my work and show a green tick when everything is fine. My claim is that a green tick tells you nothing until you have seen that test show red. Two of mine showed green when the green meant nothing, and I learned it by accident. A third I trusted only after I had broken my code on purpose and watched it go red.

Some background on how I check my work. The code that does the real job, running the model, is llama.cpp, a free, open-source program that Llama Bro is built on. llama.cpp comes with a small program of its own that takes requests and answers them. A request here is a message one program sends another, asking it to do a job, such as "answer this chat", and the answer comes back the same way. I call llama.cpp's own program the original. My code has to answer requests exactly as the original does. So most of my tests send the same requests to both, the original and mine, and check that the answers match.

## A test that compared a coin toss

One test sent a long run of requests to both, in the same order, and compared every answer. Some of those requests are what I call a warm-up. While the model has nothing else to do, the app quietly passes it the conversation so far, so that it has already read it by the time you send your next message, and you do not wait for that reading. Nobody asks for an answer during a warm-up, but the model still writes one word anyway, and it picks that word at random, like a fresh coin toss each time. Nobody ever sees that word. The app throws it away.

My test compared that word anyway. Two random picks match only some of the time. The test passed for a long time, because the picks happened to match. Then they did not, and the test failed. My code had been fine all along. Only the test was wrong.

I ran it twice more, and it failed once and passed once. [The full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f52) is in the project's notes. The fix was to stop comparing the word and compare what comes out the same every time: how many pieces of words of the conversation each side reported it had already read, and how many it said it had used. After that it passed three runs in a row.

The lesson I took: a test passing for a long time was not evidence that it checked something real. It was evidence that I had not yet been unlucky.

## A test that could not see the thing it looked for

The original program answers many kinds of request, such as "is the model ready?", "list your models" and "finish this line of code". My code now answers 27 of them the same way the original does (one more, for sending it a sound recording, is still to come), and I wanted a test that sends each of the 27 and checks that none of them gets the reply "I do not know that request".

I also wrote a control for it. A control is a request that should fail, to prove the test can notice failure. Mine was a request for a kind of job that does not exist, with a made-up name, which must get the "I do not know that request" reply.

The test showed green for every one of the 27 requests. The control showed red: the made-up request got the reply it should get, and my check did not see it. The reason was hidden in ready-made code my app borrows for doing work in the background. When my tests run, that borrowed code does not pass an error along as it is. It wraps it, like a letter put inside a second envelope: what my check received was a copy, with the real error inside it. My check only read the outer envelope, so it could never spot that reply. A request that went nowhere would have shown green too. The test was not checking anything.

I only noticed because the control disagreed with the test. Had I not written one, the 27 green ticks would have stayed.

## A test that proved itself only when I sabotaged the code

The third test covers a step that shortens a long conversation when it grows too long for the model to keep all of it in mind: it cuts the older part, so the chat can go on. llama.cpp has its own code for this, and I rewrote it in Kotlin, the language most Android apps are written in. To check my rewrite, I gave 400 made-up conversations, generated at random, to both llama.cpp's version and mine, and checked that both versions came out the same. The test passed.

A test that passes first time is one I do not yet trust. When this step shortens a conversation, it leaves a note in it: a summary of what it cut. If a shortening is interrupted, the note is left empty, and llama.cpp's version ignores an empty note. So I broke the rewrite on purpose: I made it treat an empty note as a real one, and cut the conversation there. The test then failed on the very first conversation. Only then did I know it could catch that kind of mistake.

## The habit

Before I trust any new test, I make it fail. I change the code to be wrong in the exact way the test is meant to catch, run it, and watch for red. Then I put the code back. Or, where that is awkward, I write a control like the made-up request above.

This is my opinion, and it follows from these three cases. In two of them the green tick did not mean what I thought: in one I found out because luck ran out, in the other because a control disagreed with its test. In the third I knew the green tick meant something only because I had broken the code first.

## The best objection

You cannot break every test on purpose, and some tests are cheap and obvious. A check that two plus two is four does not need sabotage.

That is fair. I would not do this for a test that has visibly failed before, or that checks something so simple that a wrong answer would be plain. What I do is apply it to tests that compare two big things, where "nothing differs" is the expected answer, because those are the ones that go green for the wrong reason. A test whose job is to stay quiet cannot tell you it is broken.
