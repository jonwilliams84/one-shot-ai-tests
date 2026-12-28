# Film 6: the top ten

Video: https://youtu.be/gsLj_-jI2ZU

[All the results](../README.md)

Ten AI models you can run at home, in the order a search ranked them, all given the same fourteen tests. Eight are new here. Qwen4 and NemoChonk ran theirs for earlier films.

| Place | Model | Score | The list said |
|---|---|---|---|
| 1 | NemoChonk Nano 95B | 97.7% | 1 |
| 2 | Qwen4 35B | 84.1% | 3 |
| 3 | Gemma 4 31B | 60.7% | 10 |
| 4 | gpt-oss-120b | 60.4% | 6 |
| 5 | Devstral 2 123B | 52.1% | 7 |
| 6 | Qwen3.5 122B | 46.0% | 4 |
| 7 | Qwen3.8 27B | 38.9% | 2 |
| 8 | Nemotron 3.5 Super 124B | 31.6% | 5 |
| 9 | Mistral Small 4 119B | 14.6% | 9 |
| 10 | Mistral Medium 3.5 128B | 12.9% | 8 |

The score is the average of the ten tests with a checker. For the racing driver, each track counts as the fastest time of the ten divided by the model's own time, and a track it did not finish counts as nothing. NemoChonk's results are the ones from Mistral's server software, and Qwen4's are the ones from films 1 to 3.

## The eight new ones

Checks passed, then the time taken. Click a result for the code.

| Test | Gemma 4 31B | gpt-oss-120b | Devstral 2 123B | Qwen3.5 122B | Qwen3.8 27B | Nemotron 3.5 Super 124B | Mistral Small 4 119B | Mistral Medium 3.5 128B |
|---|---|---|---|---|---|---|---|---|
| 1. [Marble run](../tests/01-marble-run) | [5 min](../tests/01-marble-run/gemma-4) | [2 min](../tests/01-marble-run/gpt-oss) | [5 min](../tests/01-marble-run/devstral-2) | [2 min](../tests/01-marble-run/qwen3.5) | [46 min](../tests/01-marble-run/qwen3.8) | [4 min](../tests/01-marble-run/nemotron-super) | [1 min](../tests/01-marble-run/mistral-small-4) | [14 min](../tests/01-marble-run/mistral-medium-3.5) |
| 2. [Fix the broken game](../tests/02-broken-game) | [10/10 · 5 min](../tests/02-broken-game/gemma-4) | [9/10 · 2 min](../tests/02-broken-game/gpt-oss) | [7/10 · 2 min](../tests/02-broken-game/devstral-2) | [9/10 · 1 min](../tests/02-broken-game/qwen3.5) | [10/10 · 3 min](../tests/02-broken-game/qwen3.8) | [10/10 · 8 min](../tests/02-broken-game/nemotron-super) | [7/10 · 1 min](../tests/02-broken-game/mistral-small-4) | [8/10 · 6 min](../tests/02-broken-game/mistral-medium-3.5) |
| 3. [Drum machine](../tests/03-drum-machine) | [5 min](../tests/03-drum-machine/gemma-4) | [1 min](../tests/03-drum-machine/gpt-oss) | [9 min](../tests/03-drum-machine/devstral-2) | [1 min](../tests/03-drum-machine/qwen3.5) | [13 min](../tests/03-drum-machine/qwen3.8) | [3 min](../tests/03-drum-machine/nemotron-super) | [1 min](../tests/03-drum-machine/mistral-small-4) | [26 min](../tests/03-drum-machine/mistral-medium-3.5) |
| 4. [Death Star](../tests/04-death-star) | [8 min](../tests/04-death-star/gemma-4) | [1 min](../tests/04-death-star/gpt-oss) | [18 min](../tests/04-death-star/devstral-2) | [4 min](../tests/04-death-star/qwen3.5) | [60 min](../tests/04-death-star/qwen3.8) | [8 min](../tests/04-death-star/nemotron-super) | [6 min](../tests/04-death-star/mistral-small-4) | [45 min](../tests/04-death-star/mistral-medium-3.5) |
| 5. [Lunar lander](../tests/05-lunar-lander) | [34/34 · 5 min](../tests/05-lunar-lander/gemma-4) | [32/34 · 3 min](../tests/05-lunar-lander/gpt-oss) | [30/34 · 16 min](../tests/05-lunar-lander/devstral-2) | [12/34 · 1 min](../tests/05-lunar-lander/qwen3.5) | [32/34 · 55 min](../tests/05-lunar-lander/qwen3.8) | [16/34 · 4 min](../tests/05-lunar-lander/nemotron-super) | [16/34 · 1 min](../tests/05-lunar-lander/mistral-small-4) | nothing made · 33 min |
| 6. [Wire puzzle](../tests/06-wire-puzzle) | [10/20 · 9 min](../tests/06-wire-puzzle/gemma-4) | [10/20 · 3 min](../tests/06-wire-puzzle/gpt-oss) | [12/20 · 48 min](../tests/06-wire-puzzle/devstral-2) | [0/20 · 3 min](../tests/06-wire-puzzle/qwen3.5) | [11/20 · 90 min](../tests/06-wire-puzzle/qwen3.8) | [7/20 · 53 min](../tests/06-wire-puzzle/nemotron-super) | [0/20 · 5 min](../tests/06-wire-puzzle/mistral-small-4) | nothing made · 36 min |
| 7. [Music box](../tests/07-music-box) | [291/292 · 7 min](../tests/07-music-box/gemma-4) | [292/292 · 4 min](../tests/07-music-box/gpt-oss) | [177/292 · 10 min](../tests/07-music-box/devstral-2) | [291/292 · 2 min](../tests/07-music-box/qwen3.5) | [272/292 · 64 min](../tests/07-music-box/qwen3.8) | [0/292 · 6 min](../tests/07-music-box/nemotron-super) | [11/292 · 5 min](../tests/07-music-box/mistral-small-4) | nothing made · 43 min |
| 8. [Apollo 11](../tests/08-apollo-11) | [20 min](../tests/08-apollo-11/gemma-4) | [7 min](../tests/08-apollo-11/gpt-oss) | [21 min](../tests/08-apollo-11/devstral-2) | [10 min](../tests/08-apollo-11/qwen3.5) | [90 min](../tests/08-apollo-11/qwen3.8) | [9 min](../tests/08-apollo-11/nemotron-super) | [3 min](../tests/08-apollo-11/mistral-small-4) | [90 min](../tests/08-apollo-11/mistral-medium-3.5) |
| 9. [Racing driver](../tests/09-racing-driver) | [510.7 s · 6 min](../tests/09-racing-driver/gemma-4) | [645.6 s · 3 min](../tests/09-racing-driver/gpt-oss) | [493.4 s · 37 min](../tests/09-racing-driver/devstral-2) | [518.9 s · 10 min](../tests/09-racing-driver/qwen3.5) | [3 of 5 tracks · 75 min](../tests/09-racing-driver/qwen3.8) | [455.9 s · 9 min](../tests/09-racing-driver/nemotron-super) | [does not load · 8 min](../tests/09-racing-driver/mistral-small-4) | [0 of 5 tracks · 75 min](../tests/09-racing-driver/mistral-medium-3.5) |
| 10. [Rubik's cube](../tests/10-rubiks-cube) | [7/14 · 18 min](../tests/10-rubiks-cube/gemma-4) | [7/14 · 13 min](../tests/10-rubiks-cube/gpt-oss) | [8/14 · 70 min](../tests/10-rubiks-cube/devstral-2) | [7/14 · 24 min](../tests/10-rubiks-cube/qwen3.5) | no solver · 75 min | [0/14 · 21 min](../tests/10-rubiks-cube/nemotron-super) | [2/14 · 6 min](../tests/10-rubiks-cube/mistral-small-4) | [0/14 · 75 min](../tests/10-rubiks-cube/mistral-medium-3.5) |
| 11. [Black hole](../tests/11-black-hole) | [0/27 · 14 min](../tests/11-black-hole/gemma-4) | [13/27 · 3 min](../tests/11-black-hole/gpt-oss) | [7/27 · 14 min](../tests/11-black-hole/devstral-2) | [15/27 · 10 min](../tests/11-black-hole/qwen3.5) | nothing made · 52 min | [0/27 · 31 min](../tests/11-black-hole/nemotron-super) | [3/27 · 5 min](../tests/11-black-hole/mistral-small-4) | [0/27 · 75 min](../tests/11-black-hole/mistral-medium-3.5) |
| 12. [The heist](../tests/12-heist) | [15/24 · 14 min](../tests/12-heist/gemma-4) | [12/24 · 7 min](../tests/12-heist/gpt-oss) | [6/24 · 22 min](../tests/12-heist/devstral-2) | [5/24 · 14 min](../tests/12-heist/qwen3.5) | [0/24 · 75 min](../tests/12-heist/qwen3.8) | [12/24 · 17 min](../tests/12-heist/nemotron-super) | [0/24 · 8 min](../tests/12-heist/mistral-small-4) | [10/24 · 75 min](../tests/12-heist/mistral-medium-3.5) |
| 13. [Clockwork orrery](../tests/13-orrery) | [10/20 · 23 min](../tests/13-orrery/gemma-4) | nothing made · 5 min | [12/20 · 48 min](../tests/13-orrery/devstral-2) | [6/20 · 36 min](../tests/13-orrery/qwen3.5) | nothing made · 75 min | [0/20 · 52 min](../tests/13-orrery/nemotron-super) | [0/20 · 7 min](../tests/13-orrery/mistral-small-4) | nothing made · 59 min |
| 14. [3D platform game](../tests/14-platform-game) | [6/26 · 20 min](../tests/14-platform-game/gemma-4) | [17/26 · 4 min](../tests/14-platform-game/gpt-oss) | [0/26 · 29 min](../tests/14-platform-game/devstral-2) | [2/26 · 6 min](../tests/14-platform-game/qwen3.5) | no page · 52 min | [1/26 · 27 min](../tests/14-platform-game/nemotron-super) | [0/26 · 13 min](../tests/14-platform-game/mistral-small-4) | [2/26 · 75 min](../tests/14-platform-game/mistral-medium-3.5) |

Six of them raced each other: every pair, on five tracks, from both starting places. Out of 50 races each, Nemotron won 42, Devstral 28, Qwen3.5 28, Qwen3.8 25, Gemma 25 and gpt-oss 2.

**This is not the Nemotron from film 3.** That was Nemotron 3.5 Lightning 30B, which could not get round a corner. This is Nemotron 3.5 Super, four times the size.

## How it was run

- One RTX PRO 6000 (Blackwell Max-Q, 96 GB) for each model. Same prompts and time limits, one job at a time.
- One go at each test. **If a go came back empty, that test got one retry.** The time is for the go that counted, or the longest go if nothing was made.
- The models were compressed by different amounts to fit the card. Devstral 2 and Mistral Medium ran on llama.cpp and the other six on vLLM, so the times are a guide, not a speed test.
- The marble run, drum machine, Death Star and Apollo 11 have no checker. They were judged by eye, not blind, and are not in the score.
- Some checkers stop early when a page breaks. Any check that never ran counts as failed.
- It is one go per test. Run it again and the middle of the table could change.
