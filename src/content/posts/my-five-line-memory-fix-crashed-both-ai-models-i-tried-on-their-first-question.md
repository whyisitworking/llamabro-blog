---
title: My five-line memory fix crashed both AI models I tried on their first question
description: A small change that should have saved a phone about 2 GB of memory loaded both test models without complaint, then crashed the moment either was asked its first question. Why it broke, the longer version that worked, and why I still did not ship it.
pubDate: 2026-12-06
updatedDate: 2026-12-13
type: breakdown
tags: [memory, llama.cpp, Llama Bro]
sources:
  - docs/research/findings.md#f59
  - docs/research/findings.md#f60
  - docs/research/findings.md#f58
  - docs/decisions.md#d30
  - research/p2/f50-load-mode/results.md#the-unmap-patch-mmap-then-unmap-the-copied-weights-f60-2026-11-05
  - research/p2/f50-load-mode/results.md
  - research/p2/f50-load-mode/results.md#qwen35-4b-q4_k_m-283-gb-file
derived:
  - { value: "0.2", from: "5.84 - 5.63" }
  - { value: "1.2", from: "7.00 - 5.84" }
  - { value: "2113", from: "5496 - 3383" }
asides: []
---

[Llama Bro](/projects/llama-bro/) is my app and the kit other apps can use for running AI models on an Android phone itself, with nothing sent over the internet. Before a model can answer anything, the phone has to bring it from storage into its working memory. That step is called loading. On one model I measured, loading used about 2 GB (gigabytes, the unit a phone's memory and storage are sold in) more memory than it needed. I wrote a five-line change to fix that. I tested it on the phone with the two models I had, running the model by itself rather than inside the app. Every time, the model loaded without complaint and then crashed as soon as I asked it its first question.

This post is about why, what the fix looked like once it worked, and why I did not ship it anyway. In short: the model sat in memory twice, and I wanted it there once.

## The short version

- A model is a big file. To use it, the phone held two copies of most of it in memory, which is wasteful on a phone that closes apps when memory runs out.
- My first fix was five lines: throw away the first copy as soon as the second one exists. Both models I tried crashed on the first question.
- The cause: both models use one part of their file for two jobs. Throwing it away after it had been copied for one job also took it away from the other job, which was still using it.
- A 14-line version that keeps track of what is still in use worked. It cut memory by about 2.1 GB and made loading only about 0.2 s slower.
- I did not ship it. Simply reading the whole file into memory the ordinary way ends with the same memory, takes about a second longer, and needs no change of mine to keep up.

## Where the two copies come from

[An earlier post](/blog/what-happens-when-llama-cpp-loads-a-model-on-a-phone/) tells this part in full, so here is only what the crash needs. Llama Bro is built on llama.cpp, a free, open-source program that does the work of running the model. By default, llama.cpp does not read the model file into memory in one go. Instead it has the phone treat the file in storage as if it were memory, and fetch each part only when something needs it. Engineers call this mapping the file.

Most of the model is then copied and laid out again in a new order, one that the phone's main processor can work through faster. The original stays in memory beside the copy, although nothing reads it again. A smaller part of the model is not copied at all: it is read straight from the mapped file, where it is, every time it is needed.

On a OnePlus 13, the main model I tested is Qwen3.5 4B, one of the AI models you can download and run on a phone. Its file is 2.83 GB. Loaded this way, it took 5,496 MiB of memory. (A MiB is a unit of memory, close to a megabyte. A thousand of them is roughly a gigabyte.) Reading the whole file into memory the ordinary way instead, which I will call the plain read, used 3,396 MiB. Same model, same answers, about 2.1 GB less.

The price was a slower load: 7.00 s against 5.63 s. Those are averages over five loads, and in each one the phone still had the file in memory from earlier loads, so it did not have to fetch it from storage again. I did not time a first load straight from storage ([the measurements](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p2/f50-load-mode/results.md)).

That left a question. Could I keep the faster load of the mapped file, and still have only one copy? The idea was simple. Once a piece of the model has been copied out of the mapped file, tell the phone it can drop that piece of the file from memory. llama.cpp can already do exactly that, but only for the parts at the very start and the very end of the file. My change did it for every piece, right after it was copied. A small change like this to llama.cpp's own code is called a patch. Mine came to 5 lines ([the first write-up](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f59)).

## What happened when I ran it

Every load finished. Then, on the first question, the model crashed. This happened with Qwen3.5 4B and again with another model, Llama 3.2 3B.

A crash right after a clean load meant the loading had finished but left something out. While loading, my change had thrown away something the model still needed, and nothing noticed until the model went looking for it.

## Why it crashed

Both models use one table of numbers twice. A model has one part that turns each small piece of your words into numbers on the way in, and another that works out what to say next on the way out. In these two models those two parts are the same numbers, so the file holds them once and both parts use that one stretch of the file. Engineers call this tying the two together.

The two uses are treated differently. The part used on the way out is one of the pieces that gets copied and laid out again. The part used on the way in is not copied: it is read straight from the mapped file, where it is.

My change saw that the copy was done, and let go of that stretch of the file. But the same stretch was still the table the other part was reading. So letting it go pulled the table out from under the part that was still using it. The next time the model reached for that table, it was not there, and it crashed ([the full record](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f60)).

The five lines were wrong in a small way: they treated "I copied this" as meaning "nobody needs the original". For a piece of the file used once, that is true. For a piece used twice, it is not.

## The version that worked

The fix was to stop deciding piece by piece. The 14-line version keeps two lists as the model loads:

- the stretches of the file that were copied out, and
- the stretches that are still read from the file where they are.

When the last piece has been loaded, it takes the first list, crosses off everything that is also on the second, and lets go of what is left. A stretch that was copied and is also still read is on both lists, so it is kept.

I measured it on the OnePlus 13, taking turns between the three ways of loading in each round. The chart shows how much memory the phone counted as belonging to the model's program after loading. For Qwen3.5 4B, over five loads each:

```sketch
kind: bars
alt: Qwen3.5 4B held 5,496 MiB of memory with the file mapped and no fix, 3,396 MiB when read the plain way, and 3,383 MiB with the 14-line fix.
caption: Qwen3.5 4B after loading, on a OnePlus 13. Memory the phone counts as belonging to the program.
unit: MiB
bars:
  - { label: "Mapped, no fix", value: 5496, tone: warm }
  - { label: Plain read, value: 3396, tone: soft }
  - { label: Mapped plus the fix, value: 3383 }
```

With the fix, loading took 5.84 s on average. The mapped load with no fix took 5.63 s, and the plain read took 7.00 s. So the fix cost about 0.2 s against the fast load, and was about 1.2 s quicker than the plain read.

```sketch
kind: bars
alt: Loading Qwen3.5 4B took 5.63 seconds on average with the file mapped, 5.84 with the fix, and 7.00 reading the file the plain way.
caption: Average of five loads each, file already in the phone's memory from earlier loads, on a OnePlus 13.
unit: s
bars:
  - { label: "Mapped, no fix", value: 5.63 }
  - { label: Mapped plus the fix, value: 5.84, tone: warm }
  - { label: Plain read, value: 7.00, tone: soft }
```

I loaded Llama 3.2 3B four times each way, and it came out the same: 4.74 s with the fix, against 4.66 s mapped and 5.45 s read plainly, and 2,747 MiB of memory against 4,355 mapped and 2,746 read plainly.

Two checks mattered more than the speed. First, I gave each model the same question in all three setups and compared the answers character for character: they were identical. Second, the speed at which the model writes its answer was the same in all three setups.

## The catch, and why I did not ship it

The fix removes the extra copy after loading. It does not remove it during loading. The whole file is mapped and read first, and the copied parts are only let go after the last piece. So while loading, memory still climbs as high as without the fix: about 5.4 GB for Qwen3.5 4B, against 3.4 GB for the plain read.

After loading, about 0.5 GB of the model is still read from the mapped file, where it is. That part is an exact match for the file in storage. So if the phone runs short of memory, it can drop that part and nothing is lost: it reads it from storage again when it is needed.

That brief climb while loading is the cost. The plain read never goes above the memory it ends with. The patched version does, briefly, and to the same height as before.

So I had two choices, both ending with one copy of the model in memory:

- **The plain read.** No patch. Loading is about 1.2 s slower for Qwen3.5 4B and about 0.8 s slower for Llama 3.2 3B. Memory never goes above where it ends up.
- **Map the file and apply the 14 lines.** About the speed of the mapped load. Memory still peaks high while loading. And it is one more change of mine to llama.cpp, which I would have to redo each time I move Llama Bro to a newer version of llama.cpp, until the people who look after llama.cpp take the change into it themselves.

I chose the plain read ([the decision](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/decisions.md#d30)). The patched version would still have jumped to about 5.4 GB while loading, and the plain read needs no change to llama.cpp at all. What it costs is about 1.2 s more loading. I had also built the patch into Llama Bro itself and run all of its tests on the phone, and they passed, so this was a choice and not a case of the patch failing.

The patch stays in my research folder, as the starting point for offering it to the people who look after llama.cpp. I have not yet checked whether someone there has already reported or suggested this. If I send it, it needs a test with a model that uses one table for both jobs, because that is exactly what my first draft had no way to see.

## What this does and does not show

I measured this on one phone, a OnePlus 13, with two models. Both of them use one table for two jobs, which is why the five-line version crashed on every model I tried. I cannot say how many other models do the same, but the trap applies to any model that does.

## The details, for engineers

Everything above is the whole story. This section is the exact figures, for anyone who wants to check the work or build on it.

- **Setup.** llama-server from a build of llama.cpp at b12052, plus one earlier Llama Bro change, on the CPU of a OnePlus 13 (CPH2649). Context 4,096 tokens, one parallel slot, no GPU or NPU, default threads. Per run: time from launch until `/health` answers, memory as PSS from `/proc/<pid>/smaps_rollup` after the load, then one 64-token greedy `/completion`. The arms took turns within each round, with one server running per arm. The file was in the page cache for every run, so these are warm loads; cold loads were not measured, because emptying the cache needs root.
- **Tied weights.** Both models tie `output` to `token_embd`: one range of the file is loaded twice, flagged `TENSOR_DUPLICATED` (`llama-model-loader.cpp:1384-1397`). `output` is copied into the `CPU_REPACK` buffer. `token_embd` is used in place from the mapping, in another context, loaded in another `load_all_data` call.
- **The first draft.** After `ggml_backend_tensor_set` copies a tensor out of the mapping (`llama-model-loader.cpp:1748`), call the loader's existing `unmap_weight` for it. It would also have had to skip lazy tensors, and `--check-tensors`, whose checks read the mapped data after the copy. `unmap_fragment` rounds a range inward to whole pages (`llama-mmap.cpp:531-541`).
- **The 14 lines.** Two per-file lists, `mmaps_copied` and `mmaps_read`. A tensor used in place from the mapping goes on `mmaps_read`. A tensor copied out goes on `mmaps_copied`, or on `mmaps_read` if it is lazy. After the last `load_all_data`, next to upstream's own unmap of the head and tail, it unmaps copied minus read, using the loader's existing helpers `merge_ranges` and `sub_ranges`; `unmap_fragment` rounds each range inward to whole pages, so a page shared with a range still in use stays:

```cpp
mmaps_read[weight->idx].push_back({ weight->offs, weight->offs + n_size });
...
// a tensor duplicated into another context (tied token_embd/output) may still read the same range
auto & ranges = lazy.has(cur) ? mmaps_read : mmaps_copied;
ranges[weight->idx].push_back({ weight->offs, weight->offs + n_size });
...
for (const auto & r : sub_ranges(merge_ranges(mmaps_copied.at(idx)), merge_ranges(mmaps_read.at(idx)))) {
    mapping->unmap_fragment(r.first, r.last);
}
```

  The whole patch is [in the repo](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/research/p2/f50-load-mode/unmap-copied-weights.patch). The SDK carried it as `0002-unmap-copied-weights.patch` while I was testing it.
- **Qwen3.5 4B, five rounds.** Load means: mapped 5.63 s, plain read 7.00 s, fix 5.84 s. Memory: mapped 5,495 to 5,497 MiB, plain read 3,396 to 3,397, fix 3,383 to 3,395. Of that, the fix holds 522 to 534 MiB as file pages, against 19 for the plain read. Peak resident memory: mapped 5,503 MiB, plain read 3,403, fix 5,370 to 5,398. All three gave the same reply, with the same MD5 of the 64-token greedy reply.
- **Llama 3.2 3B, four rounds.** Load means: mapped 4.66 s, plain read 5.45 s, fix 4.74 s. Memory: mapped 4,355 to 4,356 MiB, plain read 2,746, fix 2,747. File pages held by the fix: 327 MiB. Peak: mapped 4,362, plain read 2,753, fix 3,926. The same reply MD5 in all three.
- **Discarded runs.** An earlier full run of the Llama rounds was thrown away. A server left over from an earlier launch stayed resident, and the script read its memory instead of the new one. The script now stops leftovers by their exact name and skips an arm if two servers are running.
- **In the SDK.** With the plain read switched back to llama.cpp's default (mapped), the device checks passed with the patch on both sides. `LifecycleDeviceTest` loaded Qwen at 3,485 MiB (plain read 3,489, mapped 5,558), Qwen then Llama at 3,446 and 2,728 MiB, and the model-switch peak was 3,875 MiB (plain read 3,443, mapped 5,545).
- **The third option, direct I/O.** `--load-mode dio` skips the page cache. It used the same memory as the plain read and was slower: a mean 7.43 s against 6.93 s and 5.77 s in that run ([the finding](https://github.com/whyisitworking/llama-bro/blob/9af22fd35c634919367ec53ea005b30dff137c96/docs/research/findings.md#f59)). It is out.
