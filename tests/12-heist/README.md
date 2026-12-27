# 12. The heist

Code that opens eight kinds of lock, and a film of the break-in.

[Read the prompt](PROMPT.txt). The models also got [sample locks](input).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [page](qwen/index.html) · [solver](qwen/crack.js) | 22/24 | 75 min |  |
| Muse Glimmer 30B | [page](muse/index.html) · [solver](muse/crack.js) | 22/24 | 26 min | The film stops at lock 5. |
| Nemotron 3.5 30B | [solver](nemotron/crack.js) | does not run | 13 min | The code does not run. |
| NemoChonk 95B, Mistral's server | [page](nemochonk-mistral/index.html) · [solver](nemochonk-mistral/crack.js) | 22/24 | 68 min |  |
| NemoChonk 95B, community server | [page](nemochonk-community/index.html) · [solver](nemochonk-community/crack.js) | **23/24** | 33 min |  |
| Qwen4 35B on Seppia, RTX 3090 | [page](qwen-3090/index.html) · [solver](qwen-3090/crack.js) | 18/24 | 37 min |  |
| Qwen4 35B on Seppia, RTX PRO 6000 | [page](qwen-pro-6000/index.html) · [solver](qwen-pro-6000/crack.js) | 21/24 | 49 min |  |
| Gemma 4 31B | [solver](gemma-4/crack.js) · [page](gemma-4/index.html) | 15/24 | 14 min |  |
| gpt-oss-120b | [solver](gpt-oss/crack.js) · [page](gpt-oss/index.html) | 12/24 | 7 min |  |
| Devstral 2 123B | [solver](devstral-2/crack.js) · [page](devstral-2/index.html) | 6/24 | 22 min |  |
| Qwen3.5 122B | [solver](qwen3.5/crack.js) · [page](qwen3.5/index.html) | 5/24 | 14 min |  |
| Qwen3.8 27B | [solver](qwen3.8/crack.js) | 0/24 | 75 min | The code does not parse. |
| Nemotron 3.5 Super 124B | [solver](nemotron-super/crack.js) · [page](nemotron-super/index.html) | 12/24 | 17 min |  |
| Mistral Small 4 119B | [solver](mistral-small-4/crack.js) · [page](mistral-small-4/index.html) | 0/24 | 8 min | No `crack` function. |
| Mistral Medium 3.5 128B | [solver](mistral-medium-3.5/crack.js) | 10/24 | 75 min |  |

## How it is checked

24 hidden locks, ten seconds for each. A slower or busy computer can score lower than ours did.

```sh
npm run check 12 qwen
```

Run it from the top folder, after `npm install`.

First used in [film 3](../../films/3-the-decider.md). [Back to all the results](../../README.md)
