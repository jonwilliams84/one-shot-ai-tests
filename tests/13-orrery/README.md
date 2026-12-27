# 13. Clockwork orrery

A brass clockwork solar system with working gears, built in Blender.

[Read the prompt](PROMPT.txt).

| Model | Made | Check | Time | Notes |
|---|---|---|---|---|
| Qwen4 35B | [script](qwen/orrery.py) · [picture](qwen/still.jpg) | 18/20 | 26 min |  |
| Muse Glimmer 30B | [script](muse/orrery.py) · [picture](muse/still.jpg) | 19/20 | 56 min |  |
| Nemotron 3.5 30B | [script](nemotron/orrery.py) | nothing made | 3 min | The script never ran. |
| NemoChonk 95B, Mistral's server | [script](nemochonk-mistral/orrery.py) · [picture](nemochonk-mistral/still.jpg) | **20/20** | 51 min |  |
| NemoChonk 95B, community server | [script](nemochonk-community/orrery.py) · [picture](nemochonk-community/still.jpg) | **20/20** | 22 min |  |
| Qwen4 35B on Seppia, RTX 3090 | [script](qwen-3090/orrery.py) · [picture](qwen-3090/still.jpg) | **20/20** | 52 min |  |
| Qwen4 35B on Seppia, RTX PRO 6000 | [script](qwen-pro-6000/orrery.py) · [picture](qwen-pro-6000/still.jpg) | 19/20 | 46 min | The Moon goes round 14.37 times a year, not 13.37. |
| Gemma 4 31B | [script](gemma-4/orrery.py) · [picture](gemma-4/still.jpg) | 10/20 | 23 min |  |
| gpt-oss-120b | – | nothing made | 5 min | Two goes. |
| Devstral 2 123B | [script](devstral-2/orrery.py) · [picture](devstral-2/still.jpg) | 12/20 | 48 min |  |
| Qwen3.5 122B | [script](qwen3.5/orrery.py) · [picture](qwen3.5/still.jpg) | 6/20 | 36 min |  |
| Qwen3.8 27B | – | nothing made | 75 min |  |
| Nemotron 3.5 Super 124B | [script](nemotron-super/orrery.py) | 0/20 | 52 min | The script never saved a model. Second go; the first came back empty. |
| Mistral Small 4 119B | [script](mistral-small-4/orrery.py) | 0/20 | 7 min | The script never saved a model. |
| Mistral Medium 3.5 128B | – | nothing made | 59 min | Two goes. |

## How it is checked

The finished machine is measured in Blender.

```sh
cd tests/13-orrery/qwen
blender -b --factory-startup -P orrery.py
blender -b --factory-startup orrery.blend -P ../check/check.py -- result.json
```

Needs Blender 5.3.

First used in [film 3](../../films/3-the-decider.md). [Back to all the results](../../README.md)
