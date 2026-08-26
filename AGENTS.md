# AGENTS.md — VECTOR

## 0. Project Identity

**Project name:** VECTOR

**Genre:** High-speed mathematical arcade / reflex / movement game

**Primary platform:** Desktop web browser

**Secondary platform:** Mobile/tablet can be considered later, but desktop keyboard play is the priority.

**Core fantasy:**  
The player is not directly controlling a character. The player is controlling a **velocity vector** while flying through a fast, reactive, mathematical obstacle course.

The rules should be understandable in seconds, but mastering the game should require:
- reaction speed,
- prediction,
- spatial awareness,
- mental arithmetic,
- vector intuition,
- rhythm,
- route planning,
- risk management,
- muscle memory.

This is a **complete game**, not an MVP.

Do not reduce the scope to a toy prototype unless required temporarily during implementation. Build the complete experience described here.

---

# 1. Product Philosophy

VECTOR should have the simplicity of a classic arcade game and the depth of a system-heavy puzzle.

The player should feel:

> "I understand what I need to do."

followed by:

> "Doing it at this speed is insanely hard."

The game must never become complicated because of menus, currencies, inventories, skill trees, or unnecessary features.

Complexity must emerge from:
- movement,
- momentum,
- math constraints,
- timing,
- geometry,
- chained transformations,
- speed.

The player controls very few inputs, but those inputs create many possible outcomes.

---

# 2. Design Principles

Follow these principles throughout development.

## 2.1 One clear core mechanic

The main mechanic is always:

> Change your velocity vector and survive.

The player does NOT directly move up/down/left/right.

Instead, input changes velocity.

---

## 2.2 Easy to understand, hard to master

A brand-new player should understand the basics within the first minute.

A skilled player should still discover new techniques after hours.

---

## 2.3 Speed should create complexity

Do not solve difficulty by adding dozens of rules.

Use:
- higher velocity,
- smaller windows,
- shorter reaction time,
- more obstacle interactions,
- chained transformations,
- fewer visual hints.

---

## 2.4 Failure must feel fair

Every death should make the player think:

> "I know what I did wrong."

Never:
- hide important information,
- spawn unavoidable obstacles,
- change rules without warning,
- use random layouts that create impossible states.

---

## 2.5 Instant replay loop

Death to restart should be nearly immediate.

Target:
- death impact,
- result flash,
- press R / Space,
- restart.

No unnecessary loading or transition screens.

---

## 2.6 Clean visual communication

Every game rule must be visually obvious.

A player should not need to pause and read paragraphs while playing.

Use:
- consistent icons,
- consistent mathematical notation,
- consistent colors,
- short labels,
- pre-gate previews,
- animation,
- sound cues.

---

# 3. Core Controls

Desktop controls:

- `W` = increase vertical velocity
- `S` = decrease vertical velocity
- `D` = increase horizontal velocity
- `A` = decrease horizontal velocity
- `SPACE` = invert current velocity
- `R` = instant restart after death
- `ESC` = pause
- `TAB` = temporarily show expanded rule explanation during non-ranked/training modes

The movement system should feel responsive.

Input must register immediately.

---

# 4. Coordinate System

Use an intuitive screen coordinate system internally, but display mathematical values to the player in a conventional way.

Recommended display convention:

- positive X = right
- negative X = left
- positive Y = up
- negative Y = down

Player velocity:

`v = (x, y)`

Example:

`v = (3, -2)`

means:
- moving right strongly,
- moving downward moderately.

---

# 5. Core Physics

The player has:
- position,
- velocity,
- optional acceleration effects,
- collision radius.

The player does not instantly move one grid unit.

Movement is continuous.

## 5.1 Input

Each directional key changes velocity by a fixed impulse.

Example:

`D`:

`vx += 1`

`A`:

`vx -= 1`

`W`:

`vy += 1`

`S`:

`vy -= 1`

---

## 5.2 Velocity limits

Velocity should not grow without technical limits.

Use a configurable maximum magnitude.

However, high-speed sections should deliberately allow dangerous velocity values.

---

## 5.3 Movement feel

Movement must feel:
- smooth,
- fast,
- precise,
- deterministic.

Do not use heavy floaty physics.

The player should eventually develop exact intuition about how many inputs are needed to change direction.

---

## 5.4 Input buffering

Use a small input buffer so fast keypresses do not get dropped.

The game should support rapid sequences such as:

`A A W SPACE D D`

without missing commands.

---

# 6. Player Visual

The player should be minimal.

Recommended appearance:
- glowing geometric dot,
- small directional marker,
- subtle motion trail,
- velocity arrow.

The player must remain readable at high speed.

Do not use a humanoid character.

---

# 7. Game Structure

The game is divided into **Runs**.

A Run contains multiple **Rounds**.

Each Round is a short procedural course.

Example:

- Round 1
- Round 2
- Round 3
- Round 4
- Round 5
- etc.

A player keeps going until they die.

---

# 8. Round Philosophy

Each round should take approximately:

- early game: 10–20 seconds
- mid game: 15–30 seconds
- late game: 20–40 seconds

A round should feel like a compact challenge with a clear start and finish.

At the end of a successful round:
- time briefly slows,
- final gate reacts,
- motion trail blooms,
- score counts upward,
- a satisfying completion animation plays,
- next round loads seamlessly.

Avoid sending the player back to a menu.

---

# 9. Round Completion Animation

Round completion must feel rewarding.

Use layered effects:

1. Player crosses the final gate.
2. Time slows to approximately 30–40%.
3. The player trail brightens.
4. Geometric lines expand outward from the final gate.
5. The screen slightly zooms.
6. Completed math symbols dissolve into particles.
7. Score and combo animate upward.
8. A short audio sting plays.
9. Text appears:
   - `ROUND CLEAR`
   - `PERFECT VECTOR`
   - `CLEAN RUN`
   - `HIGH VELOCITY`
   depending on performance.
10. The world smoothly morphs into the next round.

The animation should feel premium but last roughly 1–1.5 seconds.

Never make the player wait several seconds.

---

# 10. Core Gate System

Gates are the primary mathematical mechanic.

A gate checks the player's velocity at the instant of crossing.

Each gate clearly displays the rule.

A correct crossing:
- gate flashes,
- satisfying sound,
- particles,
- score increment.

An incorrect crossing:
- immediate failure,
- clear explanation of what condition failed.

---

# 11. Gate Categories

## 11.1 Sign Gates

Examples:

`x > 0`

`x < 0`

`y > 0`

`y < 0`

These should appear very early.

---

## 11.2 Equality Gates

Examples:

`x = 0`

`y = 0`

`x = y`

`x = -y`

---

## 11.3 Magnitude Gates

Examples:

`|x| > |y|`

`|y| > |x|`

`|v| > 5`

`|v| < 4`

Where:

`|v| = sqrt(x² + y²)`

---

## 11.4 Sum Gates

Examples:

`x + y > 0`

`x + y < 0`

`x + y = 3`

`x - y > 2`

---

## 11.5 Product Gates

Examples:

`xy > 0`

`xy < 0`

These require understanding sign combinations.

---

## 11.6 Parity Gates

Examples:

`x is even`

`y is odd`

`x + y is even`

Use very clear visual notation.

Do not introduce these before the player understands basic vector manipulation.

---

## 11.7 Modular Gates

Examples:

`x mod 3 = 1`

`(x+y) mod 4 = 0`

These belong only in advanced rounds.

---

## 11.8 GCD Gates

Examples:

`gcd(|x|, |y|) > 1`

`gcd(|x|, |y|) = 1`

Use sparingly.

---

## 11.9 Region Gates

Instead of only a text condition, sometimes display a vector-plane mini diagram.

Examples:
- first quadrant,
- second quadrant,
- inside radius,
- outside radius.

This adds visual variety.

---

# 12. Gate Readability

Every gate must communicate three things:

1. What is being tested?
2. Where is the valid path?
3. How long until the player reaches it?

Use visual preview markers.

When a gate enters view:
- rule appears early,
- valid lane subtly highlights,
- player's current vector is visible,
- optional mini-result indicator can show current state.

Example:

`CURRENT: x+y = 2`

`REQUIRED: x+y < 0`

This is allowed in beginner mode.

Later modes may reduce assistance.

---

# 13. Rule Introduction System

Never dump every mechanic on the player.

Introduce mechanics gradually.

When a new rule appears:

1. briefly slow the game,
2. show a clean rule card,
3. provide one visual example,
4. give the player a safe first interaction,
5. resume normal play.

Example:

`NEW RULE`

`x + y > 0`

`The sum of your velocity components must be positive.`

Show:

`(3, -1) → 2 ✓`

`(-4, 2) → -2 ✕`

Then immediately let the player try it.

---

# 14. Tutorial

The tutorial should be playable, not text-heavy.

## Tutorial Stage 1 — Movement

Teach:
- D increases x,
- A decreases x,
- W increases y,
- S decreases y.

Visualize velocity.

---

## Tutorial Stage 2 — Momentum

Teach that changing velocity does not instantly stop movement.

Give the player a wall and make them brake.

---

## Tutorial Stage 3 — Inversion

Teach SPACE.

Example:

`(4, -2) → (-4, 2)`

---

## Tutorial Stage 4 — Gates

Introduce:
- x > 0
- x < 0
- y > 0
- y < 0

---

## Tutorial Stage 5 — Combined movement

Require obstacle avoidance and gate solving simultaneously.

End with a satisfying first `ROUND CLEAR`.

---

# 15. Obstacle System

Obstacles create spatial pressure independent of math gates.

---

## 15.1 Static Walls

Basic collision geometry.

---

## 15.2 Narrow Tunnels

Require controlled momentum.

---

## 15.3 Moving Walls

Move rhythmically.

Movement pattern must be predictable.

---

## 15.4 Rotating Bars

Require timing.

---

## 15.5 Pulse Barriers

Alternate between solid and passable.

Always telegraph state changes.

---

## 15.6 Closing Gates

Open when approached and begin closing.

Creates urgency.

---

## 15.7 Moving Safe Zones

Player must match motion while satisfying a vector rule.

---

# 16. Vector Transformation Objects

These objects transform velocity when crossed.

They should have unmistakable visual icons.

---

## 16.1 Multiply

`×2`

`(2, -1) → (4, -2)`

---

## 16.2 Divide

`÷2`

`(6, 4) → (3, 2)`

Only use when transformation produces valid intended values.

---

## 16.3 Swap

`SWAP`

`(x, y) → (y, x)`

---

## 16.4 Rotate 90°

`ROTATE`

`(x, y) → (-y, x)`

---

## 16.5 Mirror X

`MIRROR X`

`(x, y) → (-x, y)`

---

## 16.6 Mirror Y

`MIRROR Y`

`(x, y) → (x, -y)`

---

## 16.7 Normalize

Reduce velocity magnitude while preserving approximate direction.

Use only in later stages.

---

# 17. Gravity Wells

Gravity wells should be one of the signature advanced mechanics.

They continuously bend velocity.

Player can use them:
- accidentally,
- defensively,
- strategically,
- for speed boosts,
- to perform slingshot trajectories.

Gravity wells should be visually obvious.

Use:
- curved space-like grid distortion,
- particle orbit,
- predicted trajectory arc.

Never make their influence invisible.

---

# 18. Boost Rings

Boost rings increase speed.

Examples:
- ×1.5
- ×2
- directional boost.

They should be high-risk, high-reward.

Passing through one may award bonus score.

---

# 19. Brake Zones

Brake zones reduce velocity smoothly.

These give the level designer another tool for pacing.

They can create a rhythm:

fast → technical → fast → technical.

---

# 20. Risk Routes

Some rounds should include optional dangerous routes.

Example:

Normal route:
- larger gate,
- slower section,
- +1 score multiplier.

Risk route:
- narrow corridor,
- boost ring,
- harder condition,
- +3 multiplier.

The player chooses in real time.

This adds depth without adding new controls.

---

# 21. Combo System

Combos reward consistent execution.

Combo increases when:
- gates are crossed correctly,
- player avoids collisions,
- optional challenges are completed.

Combo breaks when:
- player clips a forgiving obstacle,
- misses an optional target,
- uses a bailout mechanic if one exists.

Death ends the run.

---

# 22. Skill Bonuses

Award special bonuses.

Examples:

## PERFECT CENTER

Cross gate near exact center.

## NEEDLE

Pass through a very narrow gap.

## SPEED DEMON

Cross gate above a speed threshold.

## ZERO CORRECTION

Pass multiple gates without adjusting velocity.

## LAST SECOND

Make the required velocity change within a short window before gate crossing.

## CLEAN ROUND

Complete a round without collision or combo break.

## PERFECT VECTOR

Cross every mathematical gate correctly and hit high precision thresholds.

## ORBITAL

Use a gravity well to perform a successful slingshot.

## THREAD THE NEEDLE

Pass through multiple narrow obstacles in sequence.

---

# 23. Score

Score should reflect skill, not grind.

Possible score formula:

Base:
- distance,
- round completion,
- gate completion.

Modifiers:
- combo,
- speed,
- precision,
- risk route,
- optional objective.

Keep the visible score simple.

Do not show a complicated equation during play.

Detailed breakdown can appear after death.

---

# 24. Run Summary

After death show:

- final score,
- best score,
- rounds completed,
- highest velocity,
- longest combo,
- perfect gates,
- average gate reaction time,
- number of vector corrections,
- hardest rule solved,
- run duration.

Also show one fun stat:

Examples:

`YOU CHANGED X 184 TIMES`

`FASTEST SPEED: 14.72`

`CLOSEST WALL MISS: 3 PX`

`MOST CHAOTIC VECTOR: (-11, 13)`

---

# 25. Death Experience

Death should be sharp and satisfying.

Sequence:

1. collision / failed gate,
2. 100–200 ms freeze frame,
3. geometric crack,
4. trail shatters,
5. low-frequency impact sound,
6. failed condition appears.

Example:

`FAILED: x+y < 0`

`YOUR VECTOR: (4, -2)`

`4 + (-2) = 2`

Then result card.

This teaches the player without feeling like a lecture.

---

# 26. Difficulty Curve

Difficulty must be procedural but curated.

Do not simply increase speed forever.

Difficulty dimensions:

- velocity,
- obstacle density,
- gate frequency,
- mathematical complexity,
- transformation chains,
- gate size,
- reaction time,
- visual clutter,
- gravity strength,
- optional risk routes.

Increase only a few dimensions at once.

---

# 27. Difficulty Tiers

## Tier 1 — Orientation

Rules:
- sign gates,
- simple walls.

Speed:
low.

Purpose:
learn controls.

---

## Tier 2 — Momentum

Add:
- narrow tunnels,
- equality gates,
- moving walls.

---

## Tier 3 — Calculation

Add:
- x+y,
- x-y,
- absolute values,
- boosts.

---

## Tier 4 — Transformation

Add:
- swap,
- mirror,
- rotate,
- chained gates.

---

## Tier 5 — Flow

Add:
- gravity wells,
- faster sequences,
- optional risk routes,
- fewer assistance indicators.

---

## Tier 6 — Expert

Add:
- modular conditions,
- GCD conditions,
- high velocity,
- tight timing,
- transformation chains.

---

## Tier 7 — VECTOR STATE

Endless expert mode.

Minimal assistance.

Extremely fast.

Designed for high scores and mastery.

---

# 28. Procedural Generation

Rounds should be procedurally assembled from handcrafted components.

Do NOT generate arbitrary random geometry.

Use:
- validated room templates,
- validated obstacle sequences,
- rule templates,
- safe path constraints.

Every generated round must be mathematically and physically solvable.

---

# 29. Solvability Validator

Build an internal validator.

Before a round is accepted:
- simulate reachable velocity states,
- test collision-free paths,
- ensure gates can be satisfied,
- reject impossible layouts.

This is important.

The player should never die because the generator created an impossible state.

---

# 30. Training Mode

Include a dedicated training mode.

Allow player to practice:
- momentum,
- sign gates,
- sums,
- parity,
- transformations,
- gravity wells,
- high speed.

Training mode can include:
- slower game speed,
- trajectory prediction,
- gate solution hints,
- unlimited retry,
- no leaderboard implications.

---

# 31. Challenge Modes

Full game should contain multiple modes.

## CLASSIC

Main endless run.

---

## SPRINT

Fixed sequence of rounds.

Goal:
fastest completion time.

---

## ZEN VECTOR

No death from math mistakes.

Lower speed.

Designed for practicing movement.

---

## BLIND VECTOR

Advanced mode.

Velocity numbers are hidden.

Player relies on direction, trail, and intuition.

---

## OVERDRIVE

Game begins at high speed.

For experienced players.

---

## DAILY VECTOR

One deterministic daily seed.

Everyone receives the same round sequence.

Track:
- best score,
- completion time,
- leaderboard-ready structure.

Actual online leaderboards can be implemented if desired, but the game must work fully without accounts.

---

# 32. Visual Style

The UI should be:
- clean,
- minimal,
- premium,
- geometric,
- dark,
- futuristic,
- non-generic.

Avoid:
- generic gradients everywhere,
- oversized glassmorphism cards,
- random glowing blobs,
- excessive neon,
- AI-looking dashboard UI,
- cluttered HUDs.

Use restraint.

---

# 33. World Visual Language

Recommended:

- dark background,
- thin luminous geometry,
- subtle grid,
- clean mathematical typography,
- restrained particle effects,
- motion trails,
- soft depth,
- directional light streaks.

The game should feel like:
- mathematics,
- velocity,
- signal processing,
- vector geometry,
- high-speed simulation.

Do not copy the visual identity of another game.

---

# 34. HUD

During gameplay show only essential information.

Recommended layout:

Top left:
- score,
- round.

Top center:
- next gate rule.

Bottom left:
- current velocity `(x, y)`.

Bottom center:
- speed magnitude.

Right:
- combo.

Optional:
- tiny trajectory preview.

Everything should remain readable in peripheral vision.

---

# 35. Velocity Visualization

Provide multiple simultaneous cues:

1. numeric:
   `(4, -2)`

2. arrow:
   direction and magnitude

3. player trail

4. optional tiny vector graph

Beginners need all of these.

Expert modes can disable some.

---

# 36. Rule Color System

Use semantic colors consistently.

Example roles:

- safe / correct,
- danger,
- neutral rule,
- transformation,
- bonus,
- gravity.

Do not rely on color alone.

Include icons and shapes for accessibility.

---

# 37. Animation Principles

Animations should communicate game state.

Use animation for:

- successful gate crossing,
- failed gate,
- velocity change,
- speed increase,
- vector inversion,
- transformations,
- round completion,
- combo increase,
- near misses,
- gravity influence.

Avoid animation that obscures gameplay.

---

# 38. Velocity Change Animation

Each impulse should briefly visualize the changed component.

Example after pressing `D`:

`x: 3 → 4`

Do not use giant text.

Use a subtle HUD pulse and directional streak.

---

# 39. SPACE Inversion Animation

SPACE should feel powerful.

Sequence:
- very short distortion,
- trail reverses color/brightness direction,
- player emits circular shockwave,
- velocity HUD flips,
- bass click.

Keep under ~150 ms.

---

# 40. Near Miss Effects

If player passes very close to an obstacle:
- tiny screen vibration,
- brief streak,
- subtle sound,
- optional `NEAR MISS` bonus.

Do not overdo camera shake.

---

# 41. Camera

Camera should feel dynamic but controlled.

Possible effects:
- slight forward look based on velocity,
- zoom out at extreme speed,
- small impact shake,
- round-clear zoom.

Never make camera movement harm precision.

---

# 42. Audio

Audio is essential.

Use:
- low-key electronic ambience,
- responsive movement ticks,
- gate success tones,
- combo pitch progression,
- boost sounds,
- gravity ambience,
- impact sound,
- round completion sting.

Music should become more intense as combo/speed rises.

Consider adaptive layers rather than fixed songs.

---

# 43. Audio Feedback for Math

Different gate families can have subtle sonic signatures.

Example:
- sign gate,
- sum gate,
- transform gate,
- modular gate.

The player may eventually recognize gate types partly by sound.

---

# 44. Accessibility

Include:

- motion reduction,
- screen shake toggle,
- particle density,
- contrast modes,
- colorblind-friendly palettes,
- font size options,
- key rebinding,
- audio sliders,
- visual cue alternatives for important sounds,
- game speed assistance in training mode.

Do not make core rule recognition depend only on color.

---

# 45. Main Menu

Keep it extremely clean.

Recommended:

VECTOR

- PLAY
- TRAINING
- CHALLENGES
- SETTINGS
- STATS

Show current best score subtly.

No clutter.

---

# 46. First Launch

First launch should immediately communicate movement.

Avoid a cinematic intro.

Use a short animated title sequence:
- vector lines form the word VECTOR,
- player dot enters,
- velocity arrow appears,
- title collapses into gameplay.

Then tutorial.

---

# 47. Pause Menu

Show:

- resume,
- restart,
- controls,
- current rule glossary,
- settings,
- exit run.

Do not clutter.

---

# 48. Rule Glossary

Include a beautiful interactive glossary.

Every discovered rule shows:
- notation,
- explanation,
- example,
- mini animation.

Example:

`|x| > |y|`

Meaning:
horizontal speed magnitude is greater than vertical speed magnitude.

Example:
`(5, -2) ✓`

---

# 49. Stats Page

Track:

- total runs,
- total distance,
- total gates,
- perfect gates,
- highest score,
- highest speed,
- longest combo,
- rounds completed,
- deaths by category,
- favorite velocity direction,
- total key presses,
- gravity assists,
- near misses,
- daily challenge streak.

Stats should feel fun rather than corporate.

---

# 50. Achievements

Achievements may exist, but keep them lightweight.

Examples:

- First Vector
- Speed 10
- Speed 20
- 10 Perfect Gates
- 50 Combo
- Gravity Assist
- No Corrections
- Blind Run 10
- Perfect Round
- Survive Overdrive

No currency reward is required.

Achievements are purely for mastery and fun.

---

# 51. No Monetization Systems

Do NOT add:
- coins,
- gems,
- premium currency,
- loot boxes,
- battle pass,
- advertisements,
- energy systems,
- forced login,
- paywalls.

This project exists to be fun.

---

# 52. No Fake Retention Systems

Do not add manipulative engagement loops.

Avoid:
- daily reward popups,
- artificial cooldowns,
- streak punishment,
- notification spam.

Daily challenge is fine because it is gameplay content, not retention manipulation.

---

# 53. Technology Direction

Recommended stack:

- TypeScript
- React / Next.js for app shell and menus
- HTML Canvas or WebGL for gameplay
- PixiJS is acceptable for 2D rendering
- Howler.js or Web Audio API for sound
- deterministic seeded RNG
- localStorage or IndexedDB for local stats/settings

Do not render core gameplay as hundreds of React DOM elements.

Gameplay should run inside a performant rendering layer.

---

# 54. Architecture

Suggested modules:

`/game/core`
- game loop
- timing
- state

`/game/physics`
- movement
- collision
- velocity transforms

`/game/entities`
- player
- walls
- gates
- gravity wells
- boosts
- hazards

`/game/rules`
- rule definitions
- validators
- display formatting

`/game/generation`
- round generator
- templates
- solvability validator
- seeded RNG

`/game/render`
- camera
- particles
- trails
- effects

`/game/audio`
- SFX
- music layers

`/game/ui`
- HUD
- overlays
- tutorials
- results

`/app`
- menus
- settings
- stats
- challenges

Keep simulation logic separate from rendering.

---

# 55. Deterministic Game Simulation

The core simulation should be deterministic where practical.

Benefits:
- daily seeds,
- replay debugging,
- fairness,
- future ghost/replay features.

Use fixed timestep simulation.

Avoid depending on variable frame rate for physics.

---

# 56. Performance

Target:
- 60 FPS minimum,
- 120 FPS support where possible.

The game must remain smooth under:
- long trails,
- many particles,
- complex obstacle sections.

Use:
- object pooling,
- particle limits,
- efficient collision broad-phase,
- capped trail history.

---

# 57. Input Latency

Input responsiveness is extremely important.

Avoid:
- React state for frame-by-frame input,
- unnecessary event abstraction,
- long main-thread tasks.

Keyboard events should update the game input state directly.

---

# 58. Save Data

Persist locally:

- best scores,
- stats,
- achievements,
- settings,
- tutorial completion,
- unlocked glossary entries.

No account required.

---

# 59. Replay System

Implement a lightweight replay system.

Store:
- random seed,
- frame/tick,
- inputs.

Allow:
- replay of best run,
- replay of recent death,
- optional ghost.

This will also help debugging.

---

# 60. Ghost Mode

Optional but strongly encouraged.

Allow player to race against:
- personal best ghost,
- previous run ghost.

Ghost should be subtle and never obstruct gameplay.

---

# 61. Smart Difficulty Director

Difficulty should respond slightly to skill.

Do not dramatically rubber-band.

Possible signals:
- recent gate accuracy,
- average reaction time,
- current combo,
- velocity control.

Use this only to choose appropriate handcrafted challenge templates.

Classic leaderboard mode should remain deterministic enough to be fair.

---

# 62. Game Feel Priority

If forced to choose between:
- more features,
- better movement feel,

choose better movement feel.

If forced to choose between:
- more gate types,
- better feedback,

choose better feedback.

If forced to choose between:
- more menus,
- better round generation,

choose better round generation.

The quality hierarchy is:

1. movement
2. responsiveness
3. clarity
4. round design
5. feedback
6. audio
7. progression
8. secondary features

---

# 63. Required Polish Pass

Do not stop when features merely work.

After implementation, perform repeated polish passes.

For each major system ask:

- Is the rule instantly understandable?
- Does input feel immediate?
- Is failure fair?
- Is success satisfying?
- Is the screen readable at high speed?
- Is the animation helping or distracting?
- Is this feature increasing depth or just complexity?

Remove anything that does not meaningfully improve the game.

---

# 64. Automated Testing

Write tests for:

- velocity changes,
- SPACE inversion,
- transforms,
- gate conditions,
- modular arithmetic,
- GCD conditions,
- collision edge cases,
- seeded generation,
- solvability checks,
- score calculations,
- persistence.

---

# 65. Gameplay Testing

Create debug tools.

Allow developer toggles for:

- slow motion,
- invincibility,
- show collision boxes,
- show predicted trajectory,
- set velocity,
- spawn specific gate,
- spawn specific obstacle,
- jump to difficulty tier,
- force round seed,
- display FPS,
- display physics tick.

These must not appear in normal player UI.

---

# 66. Visual Debugger

Provide a debug overlay showing:

- position,
- velocity,
- speed,
- active forces,
- collision bounds,
- gate state,
- rule evaluation,
- generator seed.

This is important for tuning.

---

# 67. Rule Engine Interface

Each mathematical rule should expose:

- ID,
- category,
- difficulty,
- display text,
- short explanation,
- examples,
- evaluation function,
- UI icon,
- valid velocity ranges,
- generation constraints.

Rules should be data-driven so new rules can be added cleanly.

---

# 68. Level Template Interface

Each challenge template should specify:

- geometry,
- entry state constraints,
- exit state constraints,
- allowed rules,
- obstacle timing,
- speed range,
- optional transformations,
- difficulty score,
- safe path requirements.

Templates should be reusable with controlled variation.

---

# 69. Round Generation Philosophy

A generated round should feel authored.

Use procedural generation to remix:
- spacing,
- rule selection,
- obstacle timing,
- transformation placement,
- route options.

Do not use randomness as a substitute for design.

---

# 70. Difficulty Scoring

Assign each mechanic a difficulty weight.

Example:

- sign rule = 1
- equality = 2
- sum = 2
- absolute value = 3
- transform = 3
- gravity = 4
- modular = 5
- tight corridor = +2
- high speed = +2
- chained transform = +3

Use total difficulty score to build fair round progression.

---

# 71. Advanced Movement Techniques

The physics should naturally allow advanced techniques.

Examples:

- braking,
- vector cancel,
- pre-turning,
- reversal,
- slingshot,
- gravity assist,
- transform chaining,
- zero-vector stall,
- high-speed precision crossing.

Do not hard-code named moves unless needed for achievements.

Let players discover them.

---

# 72. Zero Velocity

Velocity `(0, 0)` is allowed.

However:
- some hazards should punish staying still,
- certain gates can reward zeroing,
- it can be used tactically.

Do not let standing still trivialize the game.

---

# 73. Anti-Stalling Systems

Possible tools:

- scrolling world,
- closing walls,
- timer gates,
- pressure wave,
- moving camera.

Use subtly.

The player should feel pushed forward.

---

# 74. Visual World Progression

As the run advances, change visual atmosphere.

Example:

Tier 1:
clean geometry.

Tier 2:
denser grid.

Tier 3:
faster streaks.

Tier 4:
spatial distortion.

Tier 5:
deep black space and gravity lens effects.

Tier 6:
abstract mathematical environment.

Do not change readability.

---

# 75. Round Themes

Create visual/logic themes.

Examples:

## GRID
Orthogonal walls and sign rules.

## MIRROR
Reflection transformations.

## ORBIT
Gravity wells.

## PARITY
Even/odd gates.

## FRACTURE
Moving geometry.

## SIGNAL
Pulsing timed barriers.

## NULL
Zero-based conditions and minimal visual cues.

## OVERDRIVE
Boost-heavy speed course.

Themes should affect gameplay, not just background art.

---

# 76. Boss-Like Rounds

Do not create traditional bosses.

Instead create milestone challenge rounds.

Example:

`THE ORBIT`

A single large gravity structure with multiple gates.

`THE MIRROR`

Rapid series of SWAP / ROTATE / MIRROR transforms.

`THE NULL`

Player must repeatedly reach zero components under pressure.

`THE LIMIT`

Extreme speed corridor.

These can appear every 5 or 10 rounds.

---

# 77. Round Intro

Keep intros tiny.

Example:

`ROUND 12`

`ORBIT`

`Gravity bends velocity.`

Then start.

Maximum ~1 second unless player is seeing mechanic for first time.

---

# 78. Feedback Hierarchy

Critical feedback must override cosmetic feedback.

Priority:

1. collision danger
2. gate rule
3. player
4. trajectory
5. current velocity
6. score/combo
7. particles/background

Never let particles hide a wall or rule.

---

# 79. Responsive Layout

Desktop-first.

Support common browser sizes.

Keep gameplay canvas centered and scale cleanly.

HUD should adapt without covering gameplay.

Avoid browser scrolling during play.

---

# 80. Fullscreen

Provide fullscreen toggle.

Recommended shortcut:
`F`

Fullscreen should preserve resolution and input correctly.

---

# 81. Browser Behavior

Prevent accidental page scrolling from gameplay keys.

Handle:
- lost focus,
- tab switching,
- resize,
- fullscreen change.

Auto-pause if window loses focus.

---

# 82. Settings

Settings should include:

## GAMEPLAY
- trajectory preview
- beginner hints
- velocity graph
- auto-pause

## VIDEO
- fullscreen
- particles
- motion blur
- screen shake
- reduced motion

## AUDIO
- master
- music
- SFX

## CONTROLS
- key bindings

## ACCESSIBILITY
- contrast
- rule text size
- color assistance

---

# 83. Leaderboard-Ready Design

The game should work without a backend.

However, design score data so an online leaderboard could be added later.

Score submission record could include:
- score,
- seed,
- run duration,
- round count,
- checksum/version,
- replay input stream.

Do not make leaderboard infrastructure required for release.

---

# 84. Daily Challenge Seed

Daily challenge should use deterministic seed based on date.

Everyone sees the same course.

Show:
- attempts,
- best score,
- best round.

No artificial attempt limits.

---

# 85. Versioning

Gameplay physics changes can invalidate scores.

Maintain:

`GAMEPLAY_VERSION`

Include version in replay and score records.

---

# 86. Code Quality

Use:
- TypeScript strict mode,
- clear modules,
- documented public APIs,
- no giant monolithic game file,
- no unexplained magic constants.

Centralize tuning values.

Example:

`gameConfig.ts`

containing:
- impulse strength,
- max velocity,
- collision radius,
- gravity constants,
- difficulty thresholds,
- animation durations.

---

# 87. Commenting Style

Comment:
- non-obvious physics,
- procedural generation constraints,
- mathematical rules,
- tricky rendering optimizations.

Do not comment obvious code.

---

# 88. Asset Policy

Prefer generated geometry and procedural effects.

The game should not depend on large external art assets.

Use:
- shapes,
- shaders if useful,
- particles,
- typography,
- vector graphics.

This keeps the identity coherent.

---

# 89. Typography

Use a modern, technical but highly readable font.

Mathematical notation must remain clear.

Avoid excessively futuristic fonts that hurt readability.

Use monospace selectively for:
- vectors,
- gate rules,
- stats.

---

# 90. First Complete Release Requirements

The complete release should include:

- polished core movement,
- tutorial,
- classic endless mode,
- multiple mathematical gate families,
- obstacle system,
- transformation objects,
- gravity wells,
- boosts and brake zones,
- risk routes,
- combo system,
- round completion effects,
- death effects,
- scoring,
- progression,
- challenge modes,
- training mode,
- stats,
- achievements,
- glossary,
- settings,
- accessibility,
- replay system,
- ghost system,
- daily seed,
- responsive UI,
- full audio,
- performance optimization,
- automated tests,
- debug tools.

This list represents the intended complete project, not a minimal scope.

---

# 91. Development Order

Even though the final target is the complete game, build in a stable sequence.

## Phase 1 — Core Simulation
- fixed timestep
- player
- input
- velocity
- collisions

## Phase 2 — Core Game Feel
- trail
- camera
- hit feedback
- sound
- velocity UI

## Phase 3 — Gates
- rule engine
- sign rules
- sum rules
- equality
- feedback

## Phase 4 — Round System
- start
- finish
- round-clear animation
- progression

## Phase 5 — Obstacles
- walls
- moving geometry
- pulse barriers

## Phase 6 — Transformations
- boost
- swap
- rotate
- mirrors
- brakes

## Phase 7 — Gravity
- gravity wells
- orbit visuals
- slingshots

## Phase 8 — Advanced Rules
- magnitude
- parity
- modular
- GCD

## Phase 9 — Procedural Generation
- templates
- difficulty scoring
- solvability validator
- seeds

## Phase 10 — Full UX
- menu
- tutorial
- glossary
- settings
- stats

## Phase 11 — Modes
- training
- sprint
- blind
- overdrive
- daily challenge

## Phase 12 — Replay / Ghost
- input recording
- deterministic replay
- PB ghost

## Phase 13 — Polish
- animation
- audio
- transitions
- accessibility
- performance
- bug fixes

Do not call the project finished before the polish phase.

---

# 92. Codex Working Rules

When implementing:

1. Read this entire AGENTS.md before major architecture changes.
2. Preserve the game's central mechanic.
3. Do not introduce unrelated genre systems.
4. Prioritize game feel over feature count.
5. Keep every mathematical rule understandable.
6. Test every new mechanic at high speed.
7. Keep movement deterministic and responsive.
8. Never generate impossible rounds.
9. Maintain a clean UI.
10. Avoid generic AI-generated visual design.
11. Reuse coherent design tokens.
12. Keep the player able to restart almost instantly.
13. Run automated tests after meaningful physics/rule changes.
14. Validate performance after particle/rendering changes.
15. Refactor rather than letting the game loop become monolithic.

---

# 93. Self-Review Loop

After each major feature, test it in actual gameplay.

Evaluate:

### CLARITY
Can a first-time player understand what happened?

### CONTROL
Did the game respond exactly as expected?

### FAIRNESS
Could the player realistically have succeeded?

### DEPTH
Can skilled players use this mechanic better than beginners?

### SPEED
Does the mechanic remain fun when the game becomes fast?

### FEEDBACK
Does success feel satisfying?

### VISUAL QUALITY
Does it look intentional and polished?

### REPLAYABILITY
Does failure make the player want another attempt?

If any answer is no, improve the feature before moving on.

---

# 94. Final Quality Bar

VECTOR should not feel like:
- a school math game,
- a generic web game,
- a coding demo,
- a UI portfolio piece,
- an AI-generated prototype.

It should feel like a legitimate arcade game that happens to teach the player's brain vector mathematics through play.

A strong player should look almost superhuman to a beginner.

Watching expert gameplay should involve:
- rapid direction corrections,
- intentional momentum,
- perfectly timed inversions,
- gravity slingshots,
- transform chains,
- instant rule recognition,
- extremely close obstacle passes.

The final game should create the feeling:

> "The rules are simple. I just need one more run."

That is the target.
