# 10. Rubik's cube

A 3D Rubik's cube that solves itself.

[Read the prompt](PROMPT.txt).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [solver](qwen/solver.js) | 3/14 | 75 min | Solver only, no page. |
| Muse Glimmer 30B | [page](muse/index.html) · [solver](muse/solver.js) | 6/14 | 27 min | The page is blank. |
| Nemotron 3.5 30B | [page](nemotron/index.html) · [solver](nemotron/solver.js) | 3/14 | 10 min | The page is blank. |
| NemoChonk 95B, Mistral's server | [page](nemochonk-mistral/index.html) · [solver](nemochonk-mistral/solver.js) | **14/14** | 24 min |  |
| NemoChonk 95B, community server | [page](nemochonk-community/index.html) · [solver](nemochonk-community/solver.js) | **14/14** | 17 min |  |
| Qwen4 35B on Seppia, RTX 3090 | – | nothing made | 75 min | Two goes, both stopped at the 75-minute limit. |
| Qwen4 35B on Seppia, RTX PRO 6000 | – | nothing made | 68 min | Two goes. Neither left a working solver. |
| Gemma 4 31B | [page](gemma-4/index.html) · [solver](gemma-4/solver.js) | 7/14 | 18 min |  |
| gpt-oss-120b | [page](gpt-oss/index.html) · [solver](gpt-oss/solver.js) | 7/14 | 13 min |  |
| Devstral 2 123B | [page](devstral-2/index.html) · [solver](devstral-2/solver.js) | 8/14 | 70 min |  |
| Qwen3.5 122B | [page](qwen3.5/index.html) · [solver](qwen3.5/solver.js) | 7/14 | 24 min |  |
| Qwen3.8 27B | – | no solver | 75 min | Ran out of time with only working files left. |
| Nemotron 3.5 Super 124B | [page](nemotron-super/index.html) | 0/14 | 21 min | The page crashes and there is no solver file. |
| Mistral Small 4 119B | [page](mistral-small-4/index.html) · [solver](mistral-small-4/solver.js) | 2/14 | 6 min | The solver runs out of stack. |
| Mistral Medium 3.5 128B | [solver](mistral-medium-3.5/solver.js) | 0/14 | 75 min | Solver only, no page. Second go; the first came back empty. |

## How it is checked

Checks on the solver, then on the page.

```sh
npm run check 10 qwen
```

Run it from the top folder, after `npm install`.

First used in [film 3](../../films/3-the-decider.md). [Back to all the results](../../README.md)
