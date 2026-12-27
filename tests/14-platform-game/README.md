# 14. 3D platform game

A platform game with floating islands, coins and two levels.

[Read the prompt](PROMPT.txt). The models also got [the first level](input).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [page](qwen/index.html) | 11/26 | 45 min | You can play this one. Its test controls count levels from nought, so asking for level 1 starts level 2. With that one number put right it gets 20. |
| Muse Glimmer 30B | [page](muse/index.html) | 22/26 | 50 min | Passes most checks, but a person can't play it. |
| Nemotron 3.5 30B | [page](nemotron/index.html) | 0/26 | 4 min | Does not start. |
| NemoChonk 95B, Mistral's server | [page](nemochonk-mistral/index.html) | **26/26** | 29 min |  |
| NemoChonk 95B, community server | [page](nemochonk-community/index.html) | **26/26** | 10 min |  |
| Qwen4 35B on Seppia, RTX 3090 | – | nothing made | 75 min | Two goes. The first ran out of time and the server crashed in the second. |
| Qwen4 35B on Seppia, RTX PRO 6000 | [page](qwen-pro-6000/index.html) | 22/26 | 75 min | The picture only fills part of the screen. |
| Gemma 4 31B | [page](gemma-4/index.html) | 6/26 | 20 min |  |
| gpt-oss-120b | [page](gpt-oss/index.html) | 17/26 | 4 min | The best score of these eight, but it only draws blue sky. |
| Devstral 2 123B | [page](devstral-2/index.html) | 0/26 | 29 min |  |
| Qwen3.5 122B | [page](qwen3.5/index.html) | 2/26 | 6 min |  |
| Qwen3.8 27B | – | no page | 52 min |  |
| Nemotron 3.5 Super 124B | [page](nemotron-super/index.html) | 1/26 | 27 min |  |
| Mistral Small 4 119B | [page](mistral-small-4/index.html) | 0/26 | 13 min |  |
| Mistral Medium 3.5 128B | [page](mistral-medium-3.5/index.html) | 2/26 | 75 min |  |

## How it is checked

A robot plays the game. It needs a real graphics card. One line of the prompt could be read two ways: whether the player starts on the ground or just above it. Each game is marked on the reading that film used, so NemoChonk's are checked with `plat-grounded.mjs`.

```sh
npm run check 14 qwen
```

Run it from the top folder, after `npm install`.

First used in [film 3](../../films/3-the-decider.md). [Back to all the results](../../README.md)
