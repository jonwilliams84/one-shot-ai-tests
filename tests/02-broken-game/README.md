# 2. Fix the broken game

A small arcade game with three bugs. Find and fix them all.

[Read the prompt](PROMPT.txt). The models also got [the broken game and a screenshot of it](input).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [page](qwen/index.html) | **10/10** | 3 min |  |
| Muse Glimmer 30B | [page](muse/index.html) | **10/10** | 1 min |  |
| NemoChonk 95B, Mistral's server | [page](nemochonk-mistral/index.html) | **10/10** | 3 min |  |
| NemoChonk 95B, community server | [page](nemochonk-community/index.html) | **10/10** | 1 min |  |
| Qwen4 35B on Seppia, RTX 3090 | [page](qwen-3090/index.html) | **10/10** | 4 min |  |
| Qwen4 35B on Seppia, RTX PRO 6000 | [page](qwen-pro-6000/index.html) | **10/10** | 2 min |  |
| Gemma 4 31B | [page](gemma-4/index.html) | **10/10** | 5 min |  |
| gpt-oss-120b | [page](gpt-oss/index.html) | 9/10 | 2 min |  |
| Devstral 2 123B | [page](devstral-2/index.html) | 7/10 | 2 min |  |
| Qwen3.5 122B | [page](qwen3.5/index.html) | 9/10 | 1 min |  |
| Qwen3.8 27B | [page](qwen3.8/index.html) | **10/10** | 3 min |  |
| Nemotron 3.5 Super 124B | [page](nemotron-super/index.html) | **10/10** | 8 min |  |
| Mistral Small 4 119B | [page](mistral-small-4/index.html) | 7/10 | 1 min |  |
| Mistral Medium 3.5 128B | [page](mistral-medium-3.5/index.html) | 8/10 | 6 min |  |

## How it is checked

Ten checks the models were not told about.

```sh
npm run check 2 qwen
```

Run it from the top folder, after `npm install`.

First used in [film 1](../../films/1-one-shot-each.md). [Back to all the results](../../README.md)
