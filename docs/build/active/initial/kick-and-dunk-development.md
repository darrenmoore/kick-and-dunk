# Kick & Dunk — Development Roadmap

> **How to use this now.** The numbered folders in `docs/build/active/` set the order and the scope, and
> `game-screen.png` sets the look. Where this document disagrees with them, they win: it asks for more
> tools, more controls and more options than we are building. Use it for detail on rules, physics, AI and
> quality settings.

## Product vision
A high-octane, colourful 3D browser arcade sport combining British football and basketball. Five versus five, one enclosed arena, three-minute matches, simple controls and spectacular trick combinations. Designed for an eight-year-old to pick up immediately, with enough depth for adults. Prioritise fun, responsiveness and readability over simulation realism.

**Initial scope:** one arena, one human-controlled team against AI, one ball, keyboard and gamepad, no network multiplayer. A thin local server only loads and saves tool configuration and serves the built game; the game must play without it. Local two-player is a later option. All values below are initial tuning defaults, not final balance decisions.

## Engineering principles
- TypeScript, Vite, Three.js; use Rapier for free-ball physics if useful, with kinematic players and authored assisted moves. Keep rendering separate from simulation.
- Build standalone development tools before integrating gameplay. Each tool must run independently, import production modules, edit real configuration, and export reproducible assets/configuration. Never create a second implementation just for a tool.
- Use a fixed simulation timestep (initially 60 Hz), seeded randomness, explicit input commands and simulation events. Rendering may interpolate independently; tests can advance simulation without drawing.
- Keep assets local, versioned and replaceable. Start with procedural geometry and generated audio; upgrade with licensed/original GLB assets, animations and audio later. Record provenance.
- Every stage ends with a runnable demo, documented controls, automated tests where appropriate, and a human acceptance checklist. Do not move on simply because code compiles.
- No mandatory accounts, external services or runtime CDN dependencies for the game after installation.

## Repository layout
```text
src/
  core/             # clock, events, RNG, math, input, configuration
  simulation/       # players, ball, movement, rules, AI, scoring
  presentation/     # renderer, camera, animation, VFX, audio, HUD
  content/          # typed config loaders and registries
  game/             # match orchestration and menus
assets/
  characters/ animations/ arena/ audio/ textures/
content/
  characters/ moves/ arena/ effects/ audio/ presets/
server/             # thin local server: content load/save, serves the build
tools/
  character-dev/
  arena-builder/
  ball-lab/
  move-lab/
  effects-lab/
  sound-lab/
  ai-lab/
  match-lab/
tests/
  unit/ simulation/ e2e/ fixtures/
```
Each tools directory has its own HTML entry point and UI. Use one Vite multi-page application and shared imports. Provide `npm run dev`, `npm run build`, `npm run test`, `npm run test:e2e`, and `npm run test:sim`. Expose `/tools/character-dev/` and corresponding routes for each tool; production builds should optionally exclude dev tools.

## Stage 1 — Character Dev (first deliverable)
Build `/tools/character-dev/` before building the game. Create one original stylised, chunky, readable athlete; use a procedural rig initially so asset production is not a blocker. Support a replaceable GLB rig with named bones and clip mapping.

Tool layout: left character/asset browser; centre 3D orbit viewport with grid and ground; right property inspector; bottom animation timeline. Include front, side, back, three-quarter and gameplay-camera presets. Toggle skeleton, collision capsule, hitboxes, foot contacts, ball attachment sockets, shadow and wireframe.

Editable fields: body proportions, skin/hair/kit colours, jersey number, material settings, movement speed, acceleration, turn speed, jump height, dash distance, collision dimensions, sockets (feet, hands, chest), animation speed and blend times. Preview two team colour variants. Validate and export/import versioned character JSON and asset references; support reset and local drafts.

Animation library: idle, walk, run, sprint, turn, stop, dribble, jump, land, side dodge, spin dodge, tackle, stumble, pass, normal kick, charged kick, backheel, rainbow flick, bicycle kick, catch, hand dribble, jump shot, dunk, goalkeeper dive, celebration. Stub missing clips explicitly; do not imply a placeholder is finished. Include play/pause, loop, scrub, frame-step, playback speed, clip blending, root motion toggle, animation markers for ball contact/release and foot planting. Use in-place locomotion by default; simulation owns movement.

**Acceptance:** character can be configured, animated and exported, reloaded without changes, and viewed in all quality modes. Animation markers and sockets are inspectable. Automated browser smoke test opens the tool, changes a colour, selects a clip, advances playback and validates exported config. Produce a screenshot of the tool.

## Stage 2 — Arena Builder
Build `/tools/arena-builder/` for the single initial arena: a vibrant enclosed street-sports court with a football goal and elevated hoop at each end. Suggested dimensions 36 x 22 m, symmetric ends, 3.8 x 2.2 m goals, hoop height initially 3.05 m; tune for stylised player scale. No throw-ins or offside; walls rebound the ball. Keep spectators and decorations out of gameplay collision.

Provide top-down and orbit views, grid snapping, transforms, undo/redo, team spawn markers, keeper zones, goal and hoop volumes, rebound wall segments, floor friction, wall restitution, court markings, camera bounds, lighting, palette and decorative props. Show collision geometry, navigation bounds and scoring sensors. Export `arena.json` with stable object IDs. Validate mirrored goal ownership, spawn clearance, closed boundaries and valid scoring volumes. Include a test-ball launch and rebound preview. Lock a single arena for the MVP; builder is for iteration, not an in-game level editor.

**Acceptance:** export/reload arena; ball cannot escape normal boundaries; goals and hoops are identifiable from gameplay camera; both teams spawn correctly; low-quality mode preserves all collision geometry.

## Stage 3 — Ball Lab and movement foundation
Build `/tools/ball-lab/` and shared simulation primitives. Test one player and one ball in the actual arena. Modes: free physics, foot possession, hand possession, loose ball and airborne. Dribbling uses a responsive controlled target rather than unconstrained physics; release into simulation on kicks, passes, tackles and throws. Never score twice on a single crossing. Hoop score requires downward passage through the rim; football score requires crossing the goal plane inside goal bounds.

Expose ball mass/radius, gravity, friction, restitution, drag, spin, kick power, charge curve, pass assist, hoop aim assist, possession radius and release timing. Visualise velocity, predicted arc, contacts and scoring sensors. Provide repeatable launch presets, seeded tests and reset. Handle wall ricochets, goal post collisions, tunnelling and recovery from invalid states.

**Acceptance:** run scripted shots, passes, rebounds and hoop attempts; verify scoring and resets; movement and scoring outcomes are identical in headless and rendered modes for the same build, seed and inputs.

## Stage 4 — Move Lab and combo system
Build `/tools/move-lab/` with a controllable character, ball, stationary/moving defenders, action inspector and input history. Use authored moves with wind-up, active and recovery phases; animation contact markers trigger release/impact. Configurable range, velocity, assist, cooldown, stamina/hype cost, interrupt rules and hit windows. Let developers step simulation frame by frame and replay inputs.

Initial moves: quick pass, charged shot, side dodge, spin dodge, rainbow flick, backheel/rabona, wall pass, bicycle kick, jump shot, slam dunk, sprint and tackle. Contextual trick selection should be predictable; basic moves must remain useful. No long input lockouts. Successful distinct actions increase combo count within a short window (initially 3 seconds), fill Hype, and trigger celebratory feedback. Failed/spammed actions do not farm Hype. Losing possession clears combo but preserves accumulated Hype. One super shot/dunk at full Hype. Avoid guaranteed scoring; defenders may counter it.

Proposed controls: WASD / left stick move; J / south face button pass or switch; K / east shoot or tackle; L / west trick or dodge; Space / north jump or flick; Shift / right trigger sprint; E / left bumper super. Support remapping and controller disconnect. (Now: arrows and Z X C, see `020-game-engine`.) Flick into hands allows a short basketball possession window (initially 3 seconds); expiration returns ball to feet or releases it if airborne. Make the current mode obvious. Tune accessibility/assist with actual playtesting.

**Acceptance:** each move can be triggered in isolation, inspected and tuned; combo chain works and cannot be farmed; no movement stalls or permanent invulnerability; child can perform basic moves without a tutorial wall of text.

## Stage 5 — Effects Lab and Sound Lab
Build `/tools/effects-lab/` with a catalogue of reusable, event-triggered effects, preview controls, intensity/colour/size/lifetime/emission properties, seeded playback, slow motion, camera preview and particle counters. Initial effects: dash afterimages, dust, foot-contact sparks, ball trails, charge aura, impact ring, wall bounce, hoop swish, net ripple, super shot streak, goal confetti/explosion, combo pop-up and celebration. Use pooled particles, bounded emitters and optional additive materials. Keep gameplay collision and ball visibility unchanged. Include reduced-motion mode, limited flashes and camera shake slider.

Build `/tools/sound-lab/` with searchable event catalogue, play/stop/loop, pitch/volume variation, mixer groups (music, SFX, crowd, announcer), concurrency limits, mute, spatial position preview and import/export. Initial sounds: footstep, sprint, dodge whoosh, pass, kick, charge, wall thud, tackle, bounce, rim clang, net swish, whistle, goal horn, crowd cheers, combo stingers, countdown and victory. Use original/generated placeholders and upgrade later. Start audio only after a user gesture; avoid loud surprises and clipping. Music should be optional, energetic and original/licensed.

Both tools subscribe to the same typed game events (e.g. `BallKicked`, `DodgeSucceeded`, `ComboAdvanced`, `GoalScored`) used by the match. No gameplay decisions inside effects/audio handlers. Export event-to-effect/audio mapping and expose intensity presets.

**Acceptance:** every event can be auditioned independently; repeated event storms do not leak particles or audio voices; mute/reduced motion work; all events still occur in headless mode without graphics/audio.

## Stage 6 — AI Lab
Build `/tools/ai-lab/` using arena, characters, movement and ball modules. Start 1v1, then 2v2, then five-a-side. Display player role, state, target, steering vector, possession, pass candidates and decision cooldown. Provide play/pause, step, speed multiplier, scenario reset, seed, human takeover and configurable difficulty. AI uses team coordinator plus individual states: attack space, carry, pass, shoot, support, press, mark, intercept, recover; keeper tracks goal and predicts threats. Only one primary presser and optional secondary presser. Prevent crowding, use spacing and passing lanes. Difficulty changes reaction delay, decision quality and error, not impossible speed. Avoid expensive per-frame searches; stagger decisions.

**Acceptance:** teams spread out, defend both scoring options, pass and score; no permanent deadlocks; run seeded accelerated matches and report possession, shot counts, scoring, idle time and simulation errors.

## Stage 7 — Match Lab and playable game
Build `/tools/match-lab/` for full integration with score/time overrides, starting possession, difficulty, scenario presets, freeze/step, debug overlay, event log, replay export and automated bot mode. Then build the normal player-facing game using the same match orchestrator without debug UI.

Rules: five players per team including goalkeeper; three-minute clock; normal goal 1 point, hoop 2, long hoop 3, optional +1 successful combo finish (initially off until balanced). Kick-off after scoring with brief celebration (skippable/short), fast restart, no offside or throw-ins, sudden-death overtime on draw. One ball only initially. Match loop: menu -> team/character selection -> quick controls -> countdown -> live play -> results -> rematch. Assisted player switching and aiming, readable indicators, scoreboard, timer, Hype meter and combo feedback. Pause and resume safely. No slow menus, no mandatory story or unlock grind.

**Acceptance:** full matches can be played from start to results, restarted repeatedly, and completed using keyboard or controller. Score and clock remain correct during pause, slow-motion and quality changes. Test end-to-end scripted score, hoop, possession switch, super, overtime and rematch. Playtest with child; adjust pace and controls based on observed frustrations.

## Stage 8 — Polish and release
Improve original character meshes/animations, arena materials, lighting, sound, game feel, camera tracking, onboarding and responsiveness. Add optional local customisation (name, kit, number) and rematch. Add limited match modifiers only after base gameplay is fun. Profile CPU/GPU, memory and asset load. Accessibility: reduced motion, independent audio sliders, colour-independent team markers, readable UI, forgiving timing and input remapping. Provide static deployable build and a short README. No online multiplayer or additional arenas until core game is proven.

## Cross-cutting quality and automation (begin in Stage 1)
One simulation, multiple presentation profiles. Quality changes must never affect movement, collisions, AI decisions, scoring or random gameplay outcomes. Separate cosmetic RNG from simulation RNG.

| Setting | Headless | Test / Low | Medium | High |
|---|---|---|---|---|
| Renderer | none | minimal WebGL | standard | full visual polish |
| Characters | none | capsule/proxy or low-poly | normal mesh | full mesh/materials |
| Shadows | none | off or blob | limited | soft directional |
| Particles | none | off or capped at 32 | capped ~150 | capped ~400 |
| Postprocessing | none | off | optional | bloom/colour grading |
| Pixel ratio | n/a | 0.75–1 | up to 1.5 | up to 2 |
| Audio | event log only | muted default | full | full |
| Simulation | identical | identical | identical | identical |

Expose quality selection in every tool and game settings; persist preference locally. Support `?quality=low&seed=42&mute=1&debug=1` and `?quality=high` for screenshots. Headless simulation runs directly in Node without WebGL/DOM; browser smoke tests use Playwright with low settings and software rendering if needed. High mode is for visual reviews, not every automated test. Add an FPS/frame-time/entity/particle overlay in dev mode. Target responsive 60 FPS on ordinary desktops; measure actual performance rather than assume it.

Provide a dev-only browser test bridge (`window.__GAME_TEST__`) with `reset(seed, scenario)`, `step(ticks)`, `input(command)`, `snapshot()`, `events()` and pause/resume hooks. It must not ship in normal player builds. Snapshots contain serialisable positions, velocities, possession, states, clock, score and combo. Tests run in fixed ticks without wall-clock sleeps where possible. Log errors and save replay/screenshot artifacts for failed runs. Use deterministic fixture tests for scoring, possession, movement, combo, AI and match lifecycle; compare seeded snapshots within tolerances (do not promise cross-platform floating-point bit identity).

## Visual direction and references
Four reference screens to accompany this brief: (1) Character Dev editor; (2) Arena Builder editor; (3) live match in the single enclosed arena; (4) spectacular combo/goal moment in the same arena. They are conceptual art, not pixel-perfect UI or functional implementations. Keep the game itself playful and vibrant: chunky expressive original athletes, blue vs red teams, a striped grass pitch with neon edges under a sunset city, strong silhouettes, clear white ball, high angled broadcast camera, readable HUD. Dev tools should be restrained dark slate with clear labels and practical controls. Use the same underlying asset proportions and arena layout throughout. Visual effects enhance impact, not obscure the ball.

## Definition of fun
Movement responds immediately. Basic pass/shot works reliably. A clever chain feels rewarding within seconds. A child can understand where the ball is, who they control and how to score. A failed trick does not leave the player helpless. Matches produce frequent opportunities, quick restarts and satisfying sound/visual feedback. Prioritise this over adding content.
