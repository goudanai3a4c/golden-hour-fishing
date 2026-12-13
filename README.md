# Golden Hour Fishing

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/goudanai3a4c/golden-hour-fishing/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/goudanai3a4c/golden-hour-fishing/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

Fish a whole day on a lakeside dock — 06:00 to 18:00 — in **Golden Hour Fishing**, an entry for the [make.fun best fishing game bounty](https://make.fun/c/best-fishing-game-20261213-1200).

## The game

You stand on a wooden dock as the sky turns from dawn pink to noon blue to dusk orange. Charge a cast with Space or the mouse — the farther you throw, the deeper the water — and wait for the bobber to dip. Hook the fish inside the 1.3-second bite window, then fight it on the line: hold to reel in, ease off to let the tension fall, or the line snaps. Seven species live in the lake, from bluegill to a rare golden koi worth $40/kg, and the rare ones bite most in the golden hour (before 07:00, after 17:00). Every catch goes into the day's log with its weight and price; at 18:00 the harbour shop buys the whole day's catch.

- **Tension fishing**: every fish has stamina and bursts of surging; reeling tires it out, but reeling through a surge spikes the tension toward the snap.
- **A day that matters**: the clock only runs while your line is in the water, and landing a fish costs twelve minutes of handling time.
- **Tackle shop (B)**: braided line, quality bait and a long rod, bought with the day's earnings.
- **Synthesized sound**: every effect is made with WebAudio — no audio files.

## How to play

| Key | Action |
| --- | --- |
| Space / mouse | Hold to charge a cast, release to throw; press to hook; hold to reel |
| Enter | Start the day / start a new day |
| B | Tackle shop (1 / 2 / 3 to buy) |
| P | Pause |
| R | Restart the day |
| M | Mute |

## Run it

```sh
node serve.ts --port 8131
# open http://localhost:8131
```

Static files only — the game makes no network requests. `main.ts` (Node 22) builds the dossier: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
