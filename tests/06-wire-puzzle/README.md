# 6. Wire puzzle

A wire routing puzzle that can solve itself.

[Read the prompt](PROMPT.txt).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [page](qwen/index.html) · [first version](qwen/first.html) | **20/20** | 68 min |  |
| Muse Glimmer 30B | [page](muse/index.html) · [first version](muse/first.html) | 16/20 | 39 min |  |
| NemoChonk 95B, Mistral's server | [page](nemochonk-mistral/index.html) | 17/20 | 22 min |  |
| NemoChonk 95B, community server | [page](nemochonk-community/index.html) | **20/20** | 14 min |  |
| Qwen4 35B on Seppia, RTX 3090 | [page](qwen-3090/index.html) | 18/20 | 38 min | Fails the same two boards as the other card. |
| Qwen4 35B on Seppia, RTX PRO 6000 | [page](qwen-pro-6000/index.html) | 18/20 | 6 min | Fails the same two boards as the other card. |
| Gemma 4 31B | [page](gemma-4/index.html) | 10/20 | 9 min |  |
| gpt-oss-120b | [page](gpt-oss/index.html) | 10/20 | 3 min |  |
| Devstral 2 123B | [page](devstral-2/index.html) | 12/20 | 48 min |  |
| Qwen3.5 122B | [page](qwen3.5/index.html) | 0/20 | 3 min | Its wires jump over squares. |
| Qwen3.8 27B | [page](qwen3.8/index.html) | 11/20 | 90 min |  |
| Nemotron 3.5 Super 124B | [page](nemotron-super/index.html) | 7/20 | 53 min |  |
| Mistral Small 4 119B | [page](mistral-small-4/index.html) | 0/20 | 5 min |  |
| Mistral Medium 3.5 128B | – | nothing made | 36 min | Two goes. |

## How it is checked

The page gets 20 hidden boards, one at a time, with 20 seconds for each. Qwen's solver uses random numbers, so its score can change: a later run on the same computer got 19.

```sh
npm run check 6 qwen
```

Run it from the top folder, after `npm install`.

First used in [film 2](../../films/2-the-rematch.md). [Back to all the results](../../README.md)
