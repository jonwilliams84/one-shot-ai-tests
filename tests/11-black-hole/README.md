# 11. Black hole

A real-time black hole you can fly around, with a probe to drop in.

[Read the prompt](PROMPT.txt).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [page](qwen/index.html) | **27/27** | 14 min |  |
| Muse Glimmer 30B | [page](muse/index.html) | 24/27 | 75 min |  |
| Nemotron 3.5 30B | [page](nemotron/index.html) | 3/27 | 8 min | The page is black. |
| NemoChonk 95B, Mistral's server | [page](nemochonk-mistral/index.html) | **27/27** | 75 min |  |
| NemoChonk 95B, community server | [page](nemochonk-community/index.html) | 26/27 | 39 min |  |
| Qwen4 35B on Seppia, RTX 3090 | [page](qwen-3090/index.html) | 25/27 | 75 min |  |
| Qwen4 35B on Seppia, RTX PRO 6000 | [page](qwen-pro-6000/index.html) | 24/27 | 28 min |  |
| Gemma 4 31B | [page](gemma-4/index.html) | 0/27 | 14 min | The shader does not compile. |
| gpt-oss-120b | [page](gpt-oss/index.html) | 13/27 | 3 min |  |
| Devstral 2 123B | [page](devstral-2/index.html) | 7/27 | 14 min |  |
| Qwen3.5 122B | [page](qwen3.5/index.html) | 15/27 | 10 min |  |
| Qwen3.8 27B | – | nothing made | 52 min |  |
| Nemotron 3.5 Super 124B | [page](nemotron-super/index.html) | 0/27 | 31 min | The shader does not compile. Second go; the first came back empty. |
| Mistral Small 4 119B | [page](mistral-small-4/index.html) | 3/27 | 5 min |  |
| Mistral Medium 3.5 128B | [page](mistral-medium-3.5/index.html) | 0/27 | 75 min | The shader does not compile. Second go; the first came back empty. |

## How it is checked

The physics is compared with the known answers, then the picture is checked. It needs a real graphics card.

```sh
npm run check 11 qwen
```

Run it from the top folder, after `npm install`.

First used in [film 3](../../films/3-the-decider.md). [Back to all the results](../../README.md)
