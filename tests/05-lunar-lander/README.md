# 5. Lunar lander

A lunar lander game that follows an exact set of physics rules.

[Read the prompt](PROMPT.txt).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [page](qwen/index.html) · [first version](qwen/first.html) | **34/34** | 13 min |  |
| Muse Glimmer 30B | [page](muse/index.html) · [first version](muse/first.html) | **34/34** | 19 min |  |
| NemoChonk 95B, Mistral's server | [page](nemochonk-mistral/index.html) | **34/34** | 12 min |  |
| NemoChonk 95B, community server | [page](nemochonk-community/index.html) | **34/34** | 4 min |  |
| Qwen4 35B on Seppia, RTX 3090 | [page](qwen-3090/index.html) | 33/34 | 11 min | It reports its angle in radians, which the prompt does not rule out, so it was marked on a copy that converts to degrees. As it stands the checker gives 29. |
| Qwen4 35B on Seppia, RTX PRO 6000 | [page](qwen-pro-6000/index.html) | **34/34** | 8 min |  |
| Gemma 4 31B | [page](gemma-4/index.html) | **34/34** | 5 min |  |
| gpt-oss-120b | [page](gpt-oss/index.html) | 32/34 | 3 min | Second go; the first came back empty. |
| Devstral 2 123B | [page](devstral-2/index.html) | 30/34 | 16 min |  |
| Qwen3.5 122B | [page](qwen3.5/index.html) | 12/34 | 1 min | Stopped early by an error in the page. |
| Qwen3.8 27B | [page](qwen3.8/index.html) | 32/34 | 55 min |  |
| Nemotron 3.5 Super 124B | [page](nemotron-super/index.html) | 16/34 | 4 min | It reports its angle in radians, which the prompt does not rule out, so it was marked on a copy that converts to degrees. As it stands it gets 15. |
| Mistral Small 4 119B | [page](mistral-small-4/index.html) | 16/34 | 1 min | Falls through the ground. |
| Mistral Medium 3.5 128B | – | nothing made | 33 min | Two goes. |

## How it is checked

A robot pilot flies set routes and compares every step with the prompt's physics.

```sh
npm run check 5 qwen
```

Run it from the top folder, after `npm install`.

First used in [film 2](../../films/2-the-rematch.md). [Back to all the results](../../README.md)
