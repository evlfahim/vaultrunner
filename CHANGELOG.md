# Changelog

## 0.1.0

First playable release.

### Features

- Auto-runner with lane/door-shift rerouting (arrow keys or tap)
- Memory cue system: vault doors flash a short sequence before they shift; recall it to pick the right lane
- Ghost echoes from previous runs (translucent trails)
- Three difficulty tiers (Easy / Medium / Hard) with escalating cue length, door count, shift frequency and speed
- Score + best-run persistence via localStorage
- Deterministic seeded level generation with shareable `?seed=` URLs
- Pause/restart, mute, and reduced-motion support
- Crash mechanic: three consecutive missed doors end the run
- Framework-free `src/core` (types, level generation, game loop, storage, share URLs) with vitest unit tests
- Canvas renderer and WebAudio sound engine
