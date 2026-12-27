# 8. Apollo 11

A 60-second film of the Moon landing, drawn live in the browser.

[Read the prompt](PROMPT.txt). The models also got [two NASA photographs](input).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [page](qwen/index.html) · [first version](qwen/first.html) | by eye | 23 min | The first version does not start. |
| Muse Glimmer 30B | [page](muse/index.html) · [first version](muse/first.html) | by eye | 25 min | The first version does not start. |
| NemoChonk 95B, Mistral's server | [page](nemochonk-mistral/index.html) | by eye | 27 min |  |
| NemoChonk 95B, community server | [page](nemochonk-community/index.html) | by eye | 13 min |  |
| Qwen4 35B on Seppia, RTX 3090 | [page](qwen-3090/index.html) | by eye | 22 min |  |
| Qwen4 35B on Seppia, RTX PRO 6000 | [page](qwen-pro-6000/index.html) | by eye | 63 min |  |
| Gemma 4 31B | [page](gemma-4/index.html) | by eye | 20 min |  |
| gpt-oss-120b | [page](gpt-oss/index.html) | by eye | 7 min |  |
| Devstral 2 123B | [page](devstral-2/index.html) | by eye | 21 min | Black screen. |
| Qwen3.5 122B | [page](qwen3.5/index.html) | by eye | 10 min |  |
| Qwen3.8 27B | [page](qwen3.8/index.html) | by eye | 90 min |  |
| Nemotron 3.5 Super 124B | [page](nemotron-super/index.html) | by eye | 9 min |  |
| Mistral Small 4 119B | [page](mistral-small-4/index.html) | by eye | 3 min | Does not run. |
| Mistral Medium 3.5 128B | [page](mistral-medium-3.5/index.html) | by eye | 90 min |  |

## How it is checked

The checker jumps around the film, and tests its clock and whether it draws the same picture when it comes back. It gives no score; people judged the films.

```sh
npm run check 8 qwen
```

Run it from the top folder, after `npm install`.

First used in [film 2](../../films/2-the-rematch.md). [Back to all the results](../../README.md)
