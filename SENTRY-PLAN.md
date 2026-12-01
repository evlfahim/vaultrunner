# VaultRunner

> A browser runner where shifting vault doors and memory cues force rerouting, so every run teaches the player what the vault remembers.

Task: VaultRunner: browser runner where shifting vault doors and memory cues force rerouting; better than generic runners by making memory the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- kAvindu-gh/memory-glitch-runner (ghost echoes only, no door-shifting memory mechanic)
- waazy-w/LeeLink (automatic memory tracking without player-facing cue/reroute gameplay)
- Richard-Vesely/kid-games-openclaw (generic memory cards, no runner structure)
- syahiidkamil/Software-Engineer-AI-Agent-Atlas (project memory, not in-game memory)

## Features
- Auto-runner with lane/door-shift rerouting (arrow keys or tap)
- Memory cue system: vault doors flash a short sequence before they shift; player must recall to pick the right lane
- Ghost echoes from previous runs (failed attempts leave a translucent trail)
- Three difficulty tiers with escalating cue length and door-shift frequency
- Score + best-run persistence via localStorage
- Deterministic seeded level generation so runs are reproducible and shareable
- Pause/restart, mute, and reduced-motion support
- Core game logic in a framework-free TypeScript module with unit tests

## Stack
TypeScript + Vite + plain Canvas/DOM, no paid services, localStorage persistence

## Becoming a plugin
Core logic lives in src/core (pure TS, no DOM); wrap as a browser extension or WASI-style plugin by importing the core and rendering it in a content script or iframe — the runner is a self-contained web component with no external dependencies

## Steps
- [x] 1. npm create vite@latest vault-runner -- --template vanilla-ts; install vitest and jsdom
- [x] 2. Write src/core/types.ts and src/core/level.ts: seeded RNG, door/cue/lane model, deterministic level generator
- [x] 3. Write src/core/game.ts: pure update loop (tick, shift, cue recall, ghost echoes, scoring) with no DOM access
- [x] 4. Write src/core/storage.ts: localStorage wrapper for best score and settings, injectable for tests
- [x] 5. Add vitest unit tests for level generation, cue recall, and scoring; run npx vitest run
- [x] 6. Build src/ui/render.ts: canvas renderer for runner, doors, cues, ghost echoes, and HUD
- [x] 7. Build src/main.ts: input handling (arrows/tap), game loop, pause/restart, wire core to UI
- [x] 8. Add three difficulty tiers and cue-length scaling; verify with a headless smoke test
- [x] 9. Add localStorage persistence for best score and settings; verify reload keeps best run
- [x] 10. Add reduced-motion and mute toggles; verify via manual checklist
- [x] 11. Add seeded shareable level URLs (?seed=) and verify two loads of the same seed produce identical levels
- [x] 12. Write README.md: how to run (npm install && npm run dev), how to test, and how to wrap src/core as a plugin (import core, render in content script/iframe)
- [x] 13. Deduplicate listener registration in main.ts: register mute/motion/share/difficulty listeners once at module level, not inside setDifficulty()
- [x] 14. Record the previous run (ghost + best score) before restart() in setDifficulty(), or call endRun()/recordRun() before discarding the run
- [ ] 15. Render the just-finished ghost immediately by updating the current Game's ghosts array in endRun() or re-reading storage after finish
- [ ] 16. Remove the unused 'crashed' status/renderer branch or implement a crash mechanic
