# 7. Music box

A music box that plays a set tune, note for note.

[Read the prompt](PROMPT.txt).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [page](qwen/index.html) | **292/292** | 6 min |  |
| Muse Glimmer 30B | [page](muse/index.html) · [first version](muse/first.html) | **292/292** | 24 min |  |
| NemoChonk 95B, Mistral's server | [page](nemochonk-mistral/index.html) | **292/292** | 10 min |  |
| NemoChonk 95B, community server | [page](nemochonk-community/index.html) | **292/292** | 5 min |  |
| Qwen4 35B on Seppia, RTX 3090 | [page](qwen-3090/index.html) | **292/292** | 17 min |  |
| Qwen4 35B on Seppia, RTX PRO 6000 | [page](qwen-pro-6000/index.html) | 291/292 | 4 min |  |
| Gemma 4 31B | [page](gemma-4/index.html) | 291/292 | 7 min |  |
| gpt-oss-120b | [page](gpt-oss/index.html) | **292/292** | 4 min |  |
| Devstral 2 123B | [page](devstral-2/index.html) | 177/292 | 10 min |  |
| Qwen3.5 122B | [page](qwen3.5/index.html) | 291/292 | 2 min |  |
| Qwen3.8 27B | [page](qwen3.8/index.html) | 272/292 | 64 min |  |
| Nemotron 3.5 Super 124B | [page](nemotron-super/index.html) | 0/292 | 6 min | Play does nothing. |
| Mistral Small 4 119B | [page](mistral-small-4/index.html) | 11/292 | 5 min |  |
| Mistral Medium 3.5 128B | – | nothing made | 43 min | Two goes. |

## How it is checked

Each instrument is recorded alone, and the pitch, start and length of every note are measured.

```sh
npm run check 7 qwen
```

Run it from the top folder, after `npm install`.

First used in [film 2](../../films/2-the-rematch.md). [Back to all the results](../../README.md)
