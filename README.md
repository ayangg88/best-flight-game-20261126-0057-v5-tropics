# Turquoise Island Hopper

![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)
![reward](https://make.fun/badge/best-flight-game-20261126-0057/ayangg88/best-flight-game-20261126-0057-v5-tropics/reward.svg)

A tropical seaplane flight game for the make.fun **best-flight-game** bounty. Fly a bright orange seaplane across a turquoise archipelago — coral reefs glowing through the shallows, palm islands, white-sand airstrips and fishing boats — thread the gold rings, mind your fuel, and set her down on the lagoon.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server). No network, no build step.

| Key | Action |
| --- | --- |
| ← → / A D | Bank and turn |
| ↑ ↓ / W S | Pitch up / down (climb / dive) |
| Shift / Ctrl (or E / Q) | Throttle up / down |
| 1 / 2 / 3 | Pick a mission (from the title screen) |
| C | Toggle chase / cockpit camera |
| P or Esc | Pause |
| M | Mute the sound |
| Space / click | Start, restart |
| Mouse | Hold the button and she banks toward the cursor |

## Missions

1. **Island Cargo Hop** — four timed deliveries: thread every gold ring over the islands, beat the clock, earn a time bonus.
2. **Reef Ring Tour** — six rings over the coral shallows, low and slow sightseeing.
3. **Lagoon Landing** — set the seaplane down on the water inside each buoy circle. The closer to the centre, the more points.

## Flying her

- **Fuel burns** — faster the harder you push the throttle. Refuel only at the yellow-roofed floating docks: moor up slow beside one.
- **Stall** — below flying speed the wing quits and she sinks, nose down. Throttle up and level off.
- **Sea breeze** — the wind swings and pushes you sideways; the windsock on the HUD shows it.
- **Landings** — a gentle touchdown on open water is safe (throttle up to lift off again). Hit dry land or the water too fast and the floats give up.
- **Best score and best mission times** are saved in your browser.

## Sound

Fully procedural WebAudio — no audio files: the engine follows the throttle, surf breathes under you, and gulls call when you climb. Press M to mute.

## Structure

- `game/src/config.js` — tuning numbers, palette, missions
- `game/src/random.js` — seeded random source (deterministic archipelago)
- `game/src/plane.js` — the flight model: throttle, bank, pitch, stall, gusts, fuel
- `game/src/world.js` — the archipelago, rings, docks, missions, score and timers
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — procedural engine, surf and gulls
- `game/src/render.js` — the pseudo-3D chase / cockpit view
- `game/src/hud.js` — glass HUD, lit dashboard gauges, panels
- `game/src/shots.js` — screenshot staging: the real sim, flown by an autopilot
- `game/src/main.js` — boot and the one loop

Built with Muse for the make.fun best-flight-game bounty. Referral code: `ye9vf8mj`
