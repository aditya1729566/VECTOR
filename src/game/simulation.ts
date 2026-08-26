import { gameConfig } from './config'
import { appendValidatedPhrase, createInitialGateQueue, getPressurePlateau } from './difficulty'
import {
  createProjectilesForGate,
  projectileDistanceToPlayer,
  projectileHitsPlayer,
  updateProjectile,
} from './hazards'
import { getRuleById } from './rules'
import { predictTrajectory } from './trajectory'
import type { GateInstance, GateOpening, GateRuleId, HudSnapshot, InputCommand, SimulationState, Vector2 } from './types'

const DEFAULT_DISCOVERED_RULES: GateRuleId[] = ['x-positive', 'y-positive', 'x-negative', 'y-negative']

export function createInitialState(
  phase: SimulationState['phase'] = 'intro',
  gateIndex = 0,
  discoveredRuleIds: GateRuleId[] = DEFAULT_DISCOVERED_RULES,
): SimulationState {
  const queue = createInitialGateQueue(gateIndex)
  const activeRuleId = queue.gates[0]?.ruleId ?? 'x-positive'
  return {
    tick: 0,
    phase,
    position: { x: 0, y: 0 },
    velocity: { x: 0, y: 0 },
    gates: queue.gates,
    gateIndex,
    score: 0,
    combo: 0,
    bestCombo: 0,
    highestSpeed: 0,
    stabilityTime: 0,
    lastScoreBonus: null,
    bonusAge: 1,
    phraseFallbacks: queue.fallbackCount,
    trail: [{ x: 0, y: 0 }],
    flash: 0,
    shake: 0,
    deathReason: null,
    lastInput: null,
    lastInputAge: 1,
    projectiles: createProjectilesForGate(queue.gates[0]).slice(0, gameConfig.hazard.maxProjectiles),
    trajectory: predictTrajectory({ x: 0, y: 0 }, { x: 0, y: 0 }),
    nearMisses: 0,
    comicCallout: null,
    comicCalloutAge: 1,
    discoveredRuleIds: [...discoveredRuleIds],
    pendingRuleId: discoveredRuleIds.includes(activeRuleId) ? null : activeRuleId,
    debug: { showHazards: false, invincible: false },
  }
}

function clampMagnitude(vector: Vector2, max: number): Vector2 {
  const magnitude = Math.hypot(vector.x, vector.y)
  if (magnitude <= max) return vector
  const scale = max / magnitude
  return { x: vector.x * scale, y: vector.y * scale }
}

export function applyInput(state: SimulationState, command: InputCommand): void {
  if (state.phase !== 'playing' || state.pendingRuleId) return
  const next = { ...state.velocity }
  if (command === 'up') next.y += gameConfig.impulse
  if (command === 'down') next.y -= gameConfig.impulse
  if (command === 'left') next.x -= gameConfig.impulse
  if (command === 'right') next.x += gameConfig.impulse
  if (command === 'invert') { next.x *= -1; next.y *= -1 }
  state.velocity = clampMagnitude(next, gameConfig.maxVelocity)
  state.lastInput = command
  state.lastInputAge = 0
  state.flash = command === 'invert' ? 1 : Math.max(state.flash, 0.42)
}

function die(state: SimulationState, reason: string): void {
  state.phase = 'dead'
  state.deathReason = reason
  state.shake = 1
  state.flash = -1
  state.comicCallout = reason.startsWith('HOT TAKE')
    ? 'TOO SPICY'
    : reason.startsWith('MISSED')
      ? 'MISSED THE POINT'
      : reason.startsWith('FAILED')
        ? 'FACT CHECKED'
        : 'VECTOR DESTROYED'
  state.comicCalloutAge = 0
}

export function gateContainsPosition(gate: GateInstance, position: Vector2): boolean {
  return Math.abs(position.x - gate.center.x) <= gate.halfWidth &&
    Math.abs(position.y - gate.center.y) <= gate.halfHeight
}

export function findGateOpening(gate: GateInstance, position: Vector2): GateOpening | null {
  return gate.openings
    .filter((opening) => Math.abs(position.x - opening.center.x) <= opening.halfWidth &&
      Math.abs(position.y - opening.center.y) <= opening.halfHeight)
    .sort((first, second) => Number(second.risk) - Number(first.risk))[0] ?? null
}

function nearestOpening(gate: GateInstance, position: Vector2): GateOpening {
  let nearest = gate.openings[0]
  let nearestDistance = Number.POSITIVE_INFINITY
  for (const opening of gate.openings) {
    const distance = Math.hypot(
      (position.x - opening.center.x) / opening.halfWidth,
      (position.y - opening.center.y) / opening.halfHeight,
    )
    if (distance < nearestDistance) { nearest = opening; nearestDistance = distance }
  }
  return nearest
}

function scoreGate(state: SimulationState, gate: GateInstance, opening: GateOpening, speed: number): void {
  const normalizedX = Math.abs(state.position.x - opening.center.x) / opening.halfWidth
  const normalizedY = Math.abs(state.position.y - opening.center.y) / opening.halfHeight
  const precision = 1 - Math.min(1, Math.hypot(normalizedX, normalizedY) / Math.SQRT2)
  const centerBonus = Math.round(gameConfig.score.centerMax * precision * precision)
  const stabilityBonus = gate.stabilityRequired > 0 ? gameConfig.score.stabilityBonus : 0
  const base = gameConfig.score.gateBase + state.combo * gameConfig.score.comboStep + Math.round(speed * gameConfig.score.speedScale)
  const routeBonus = opening.risk ? gameConfig.score.riskRouteBonus : 0
  state.score += Math.round(base * opening.rewardMultiplier) + centerBonus + stabilityBonus + routeBonus
  const callouts: string[] = []
  if (opening.risk) callouts.push(`RISK ROUTE +${routeBonus}`)
  if (centerBonus >= gameConfig.score.centerCalloutThreshold) callouts.push(`CENTER +${centerBonus}`)
  if (stabilityBonus > 0) callouts.push(`STABLE +${stabilityBonus}`)
  state.lastScoreBonus = callouts.length > 0 ? callouts.join(' · ') : null
  state.bonusAge = 0
}

function setPendingRule(state: SimulationState, ruleId: GateRuleId): void {
  if (!state.discoveredRuleIds.includes(ruleId)) state.pendingRuleId = ruleId
}

function advanceGateQueue(state: SimulationState): void {
  state.gates.shift()
  state.gateIndex += 1
  state.stabilityTime = 0
  if (state.gates.length < gameConfig.gateQueueTarget) {
    const appended = appendValidatedPhrase(state.gates)
    state.gates.push(...appended.gates)
    if (appended.usedFallback) state.phraseFallbacks += 1
  }
  const activeGate = state.gates[0]
  if (activeGate) {
    state.projectiles.push(...createProjectilesForGate(activeGate))
    state.projectiles = state.projectiles.slice(-gameConfig.hazard.maxProjectiles)
    setPendingRule(state, activeGate.ruleId)
  }
}

function updateHazards(state: SimulationState, dt: number): boolean {
  for (const projectile of state.projectiles) {
    updateProjectile(projectile, dt)
    if (projectile.phase !== 'lethal') continue
    const distance = projectileDistanceToPlayer(projectile, state.position)
    if (projectileHitsPlayer(projectile, state.position) && !state.debug.invincible) {
      die(state, `HOT TAKE COLLISION · ${projectile.label} · DISTANCE ${distance.toFixed(2)} / ` +
        `${(projectile.radius + gameConfig.playerCollisionRadius).toFixed(2)} LIMIT`)
      return false
    }
    if (!projectile.nearMissAwarded && distance <= gameConfig.hazard.nearMissRadius &&
      distance > projectile.radius + gameConfig.playerCollisionRadius) {
      projectile.nearMissAwarded = true
      state.nearMisses += 1
      state.score += gameConfig.hazard.nearMissBonus
      state.comicCallout = projectile.seed % 2 === 0 ? 'CLEAN DODGE' : 'TOO CLOSE'
      state.comicCalloutAge = 0
      state.lastScoreBonus = `DODGE +${gameConfig.hazard.nearMissBonus}`
      state.bonusAge = 0
      state.shake = Math.max(state.shake, 0.24)
    }
  }
  for (let index = state.projectiles.length - 1; index >= 0; index -= 1) {
    if (state.projectiles[index].phase === 'expired') state.projectiles.splice(index, 1)
  }
  return true
}

export function stepSimulation(state: SimulationState, dt = gameConfig.fixedStep): void {
  if (state.phase !== 'playing' || state.pendingRuleId) return
  const activeGate = state.gates[0]
  if (!activeGate) return

  state.tick += 1
  state.position.x += state.velocity.x * gameConfig.positionScale * dt
  state.position.y += state.velocity.y * gameConfig.positionScale * dt
  predictTrajectory(state.position, state.velocity, state.trajectory)
  const pressure = getPressurePlateau(state.gateIndex)
  state.gates.forEach((gate) => { gate.z += pressure.worldSpeed * dt })
  state.flash *= Math.pow(0.006, dt)
  state.shake *= Math.pow(0.0001, dt)
  state.lastInputAge += dt
  state.bonusAge += dt
  state.comicCalloutAge += dt

  const speed = Math.hypot(state.velocity.x, state.velocity.y)
  state.highestSpeed = Math.max(state.highestSpeed, speed)
  const targetOpening = nearestOpening(activeGate, state.position)
  const targetRule = getRuleById(targetOpening.ruleId)
  state.stabilityTime = activeGate.stabilityRequired > 0 && targetRule.evaluate(state.velocity)
    ? state.stabilityTime + dt
    : 0

  if (state.tick % gameConfig.trailSampleTicks === 0) {
    state.trail.push({ ...state.position })
    if (state.trail.length > gameConfig.trailLength) state.trail.shift()
  }

  if (!updateHazards(state, dt)) return
  if (Math.abs(state.position.x) > gameConfig.boundaryX || Math.abs(state.position.y) > gameConfig.boundaryY) {
    if (!state.debug.invincible) die(state, `OUT OF BOUNDS · POSITION (${state.position.x.toFixed(1)}, ${state.position.y.toFixed(1)})`)
    return
  }
  if (activeGate.z < 0) return

  const opening = findGateOpening(activeGate, state.position)
  if (!opening) {
    if (state.debug.invincible) { advanceGateQueue(state); return }
    die(state, `MISSED EVERY OPENING · POSITION (${state.position.x.toFixed(1)}, ${state.position.y.toFixed(1)})`)
    return
  }
  const activeRule = getRuleById(opening.ruleId)
  if (!activeRule.evaluate(state.velocity)) {
    if (state.debug.invincible) { advanceGateQueue(state); return }
    const failureKind = activeRule.category === 'sign' ? 'FAILED SIGN' : 'FAILED RULE'
    die(state, `${failureKind} ${activeRule.display} · ${activeRule.explain(state.velocity)}`)
    return
  }
  if (activeGate.stabilityRequired > 0 && state.stabilityTime + 1e-9 < activeGate.stabilityRequired) {
    if (state.debug.invincible) { advanceGateQueue(state); return }
    die(state, `FAILED STABILITY ${activeRule.display} · HELD ${state.stabilityTime.toFixed(2)}s / ` +
      `${activeGate.stabilityRequired.toFixed(2)}s REQUIRED`)
    return
  }

  scoreGate(state, activeGate, opening, speed)
  state.combo += 1
  state.bestCombo = Math.max(state.bestCombo, state.combo)
  state.flash = 1
  if (opening.risk) { state.comicCallout = 'FACT CHECKED'; state.comicCalloutAge = 0 }
  advanceGateQueue(state)
}

export function toHudSnapshot(state: SimulationState): HudSnapshot {
  const activeGate = state.gates[0]
  const targetOpening = activeGate ? nearestOpening(activeGate, state.position) : null
  const gateRule = getRuleById(targetOpening?.ruleId ?? activeGate?.ruleId ?? 'x-positive')
  const stabilityRequired = activeGate?.stabilityRequired ?? 0
  return {
    phase: state.phase,
    position: { ...state.position }, velocity: { ...state.velocity }, speed: Math.hypot(state.velocity.x, state.velocity.y),
    highestSpeed: state.highestSpeed, gateIndex: state.gateIndex, gateRule,
    upcomingGates: state.gates.slice(0, gameConfig.renderGateCount).map((gate) => ({
      index: gate.index, rule: getRuleById(gate.ruleId), center: { ...gate.center }, halfWidth: gate.halfWidth,
      halfHeight: gate.halfHeight, z: gate.z, stabilityRequired: gate.stabilityRequired,
      phrasePosition: gate.phrasePosition, phraseLength: gate.phraseLength,
      openings: gate.openings.map((opening) => ({ ...opening, center: { ...opening.center } })), hazardPattern: gate.hazardPattern,
    })),
    pressure: getPressurePlateau(state.gateIndex), stabilityTime: state.stabilityTime, stabilityRequired,
    stabilityProgress: stabilityRequired > 0 ? Math.min(state.stabilityTime / stabilityRequired, 1) : 0,
    score: state.score, combo: state.combo, flash: state.flash, deathReason: state.deathReason,
    lastInput: state.lastInput, lastInputAge: state.lastInputAge, lastScoreBonus: state.lastScoreBonus, bonusAge: state.bonusAge,
    projectiles: state.projectiles.map((projectile) => ({ ...projectile, position: { ...projectile.position }, previousPosition: { ...projectile.previousPosition } })),
    trajectory: state.trajectory.map((point) => ({ ...point })), comicCallout: state.comicCallout,
    comicCalloutAge: state.comicCalloutAge, pendingRule: state.pendingRuleId ? getRuleById(state.pendingRuleId) : null,
  }
}
