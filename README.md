# VaultRunner

A browser runner where shifting vault doors and memory cues force rerouting — every run teaches the player what the vault remembers.

![VaultRunner screenshot](docs/screenshots/vault-runner.png)

## Why it's better than the alternatives

| Project | What it does | What it misses |
| --- | --- | --- |
| [kAvindu-gh/memory-glitch-runner](https://github.com/kAvindu-gh/memory-glitch-runner) | Ghost echoes | No door-shifting memory mechanic |
| [waazy-w/LeeLink](https://github.com/waazy-w/LeeLink) | Automatic memory tracking | No player-facing cue/reroute gameplay |
| [Richard-Vesely/kid-games-openclaw](https://github.com/Richard-Vesely/kid-games-openclaw) | Generic memory cards | No runner structure |
| [syahiidkamil/Software-Engineer-AI-Agent-Atlas](https://github.com/syahiidkamil/Software-Engineer-AI-Agent-Atlas) | Project memory | Not in-game memory |
| **VaultRunner** | Runner + shifting doors + recall cues | — |

Memory is the mechanic, not a decoration: before a door shifts, it flashes a short cue sequence of lanes. You must recall it and be in the right lane when you pass the door.

## Features

- Auto-runner with lane/door-shift rerouting (arrow keys or tap)
- Memory cue system: doors flash a short sequence before they shift — recall it to pick the right lane
- Ghost echoes from previous runs (failed attempts leave a translucent trail)
- Three difficulty tiers (Easy / Medium / Hard) with escalating cue length and door-shift frequency
- Score + best-run persistence via localStorage
- Deterministic seeded level generation — runs are reproducible and shareable (`?seed=...`)
- Pause/restart, mute, and reduced-motion support
- Crash mechanic: three consecutive missed doors end the run
- Core game logic in a framework-free TypeScript module with unit tests

## Install and run

```bash
npm install
npm run dev
```

Then open the printed local URL (default `http://localhost:5173`).

Other scripts:

```bash
npm run build     # typecheck + production build to dist/
npm run preview   # serve the production build locally
npm test          # run the vitest suite once
npm run test:watch
```

## How to play

- **← / →** (or **A / D**): shift between lanes
- **P** / **Esc**: pause / resume
- **R** / **Enter** / **Space**: restart
- **M**: mute toggle · **V**: reduced-motion toggle
- **Tap** left/right half of the screen to shift; tap while paused/finished to resume/restart

Before a door shifts, it flashes a short cue sequence of lanes. Recall it and be in the correct lane when you pass the door. Ghost echoes from previous runs are rendered as translucent trails.

**Crash mechanic:** three consecutive missed doors end the run in a crash (`CRASHED` overlay). Clearing a door resets the consecutive-miss counter.

## Difficulty tiers

Easy / Medium / Hard (buttons in the top bar, persisted). Higher tiers increase cue length, door count, shift frequency and speed.

## Seeded levels & sharing

Levels are generated deterministically from a seed. The URL carries the seed (`?seed=...`); the 🔗 button copies a shareable link. Two loads of the same seed produce identical levels.

## Persistence

Best score, settings (mute, reduced motion, difficulty) and ghost trails are stored in `localStorage` under the `vault-runner:` prefix.

## Project layout

- `src/core/` — framework-free TypeScript game logic (types, level generation, game loop, storage, share URLs). No DOM access.
- `src/ui/` — canvas renderer and WebAudio sound engine.
- `src/main.ts` — input handling, game loop, wiring core to UI.

## Testing

```bash
npm test
```

Vitest + jsdom. Unit tests cover level generation, cue recall, scoring, storage, share URLs and headless smoke runs per difficulty tier.

## Wrapping `src/core` as a plugin

`src/core` is pure TypeScript with no DOM dependency — it can be imported and rendered anywhere (browser extension content script, iframe, WASI-style plugin host).

```ts
import { generateLevel } from './src/core/level.ts';
import { Game } from './src/core/game.ts';
import { Storage } from './src/core/storage.ts';

const level = generateLevel(12345, 'medium');
const game = new Game(level);

// Drive the loop from your own renderer:
function frame(dt: number) {
  game.tick(dt);
  // read game.distance, game.lane, game.activeCue, game.doors, game.score ...
  // render however you like (canvas, DOM, SVG)
  for (const ev of game.drainEvents()) { /* play sounds, etc. */ }
}
```

In a browser extension, import the core in a content script and render into a shadow-DOM container, or load the built app in an iframe. In a WASI-style host, compile `src/core` with your toolchain and drive `Game.tick()` from your own event loop.

Storage is injectable — pass any object with `getItem`/`setItem`/`removeItem`:

```ts
const storage = new Storage(myKeyValueStore); // e.g. an extension's storage API
```

## License

Private / unlicensed.
