# 9. Racing driver

The driver for a self-driving racing car, on tracks it has never seen.

[Read the prompt](PROMPT.txt). The models also got [the car simulator and three practice tracks](input).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [driver](qwen/driver.js) | 383.08 s | 53 min |  |
| Muse Glimmer 30B | [driver](muse/driver.js) | 395.70 s | 11 min |  |
| Nemotron 3.5 30B | [driver](nemotron/driver.js) | did not finish | 4 min |  |
| NemoChonk 95B, Mistral's server | [driver](nemochonk-mistral/driver.js) | **366.08 s** | 36 min |  |
| NemoChonk 95B, community server | [driver](nemochonk-community/driver.js) | 381.83 s | 14 min |  |
| Qwen4 35B on Seppia, RTX 3090 | [driver](qwen-3090/driver.js) | 399.71 s | 27 min |  |
| Qwen4 35B on Seppia, RTX PRO 6000 | [driver](qwen-pro-6000/driver.js) | 402.90 s | 10 min |  |
| Gemma 4 31B | [driver](gemma-4/driver.js) | 510.7 s | 6 min |  |
| gpt-oss-120b | [driver](gpt-oss/driver.js) | 645.6 s | 3 min |  |
| Devstral 2 123B | [driver](devstral-2/driver.js) | 493.4 s | 37 min |  |
| Qwen3.5 122B | [driver](qwen3.5/driver.js) | 518.9 s | 10 min |  |
| Qwen3.8 27B | [driver](qwen3.8/driver.js) | 3 of 5 tracks | 75 min |  |
| Nemotron 3.5 Super 124B | [driver](nemotron-super/driver.js) | 455.9 s | 9 min |  |
| Mistral Small 4 119B | [driver](mistral-small-4/driver.js) | does not load | 8 min | The driver has no `createDriver`. |
| Mistral Medium 3.5 128B | [driver](mistral-medium-3.5/driver.js) | 0 of 5 tracks | 75 min |  |

## How it is checked

Total time alone on five hidden tracks, so lower is better. Then the drivers race each other, with every starting order.

```sh
npm run check 9            # every driver alone, then racing each other (slow)
npm run check 9 qwen muse  # just these two
```

Run it from the top folder, after `npm install`.

In the NemoChonk film, four drivers raced 120 times: the community server's won 62, Mistral's 46, Qwen's 12 and Muse's none.

To watch a race, open [race-replay/index.html](race-replay/index.html).

**Beat them:** write your own `driver.js` from the prompt, put it in `tests/09-racing-driver/yours`, and run `npm run check 9 yours`.

First used in [film 3](../../films/3-the-decider.md). [Back to all the results](../../README.md)
