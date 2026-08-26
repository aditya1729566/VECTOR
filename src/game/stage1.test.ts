import { describe, expect, it } from 'vitest'
import { gameConfig } from './config'
import { ensureSolvablePhrase, generatePressurePhrase } from './difficulty'
import {
  createProjectilesForGate,
  hazardPatternForGate,
  projectileHitsPlayer,
  updateProjectile,
} from './hazards'
import { persistDiscoveredRule, readDiscoveredRules, RULE_DISCOVERY_KEY } from './onboarding'
import { getRuleById } from './rules'
import { createInitialState, findGateOpening, stepSimulation } from './simulation'
import { predictTrajectory } from './trajectory'
import type { GateBlueprint, GateOpening, ProjectileHazard, Vector2 } from './types'

function satisfyingVelocity(ruleId: GateOpening['ruleId']): Vector2 {
  const rule = getRuleById(ruleId)
  const candidates = [
    { x: 2, y: 0 }, { x: -2, y: 0 }, { x: 0, y: 2 }, { x: 0, y: -2 },
    { x: 2, y: 1 }, { x: -2, y: -1 }, { x: 1, y: 2 }, { x: -1, y: -2 },
  ]
  return candidates.find((candidate) => rule.evaluate(candidate)) ?? { x: 0, y: 0 }
}

describe('deterministic hot-take hazards', () => {
  it('keeps teaching gates safe and repeats authored schedules exactly', () => {
    for (let gate = 0; gate < 4; gate += 1) expect(hazardPatternForGate(gate)).toBeNull()
    const gate = generatePressurePhrase(6)[0]
    expect(gate.hazardPattern).toBe('horizontal-sweep')
    expect(createProjectilesForGate(gate)).toEqual(createProjectilesForGate(gate))
  })

  it('telegraphs for the configured window before becoming lethal', () => {
    const hazard = createProjectilesForGate(generatePressurePhrase(6)[0])[0]
    updateProjectile(hazard, gameConfig.hazard.telegraphSeconds - 0.01)
    expect(hazard.phase).toBe('telegraph')
    expect(hazard.position).toEqual(hazard.start)
    updateProjectile(hazard, 0.02)
    expect(hazard.phase).toBe('lethal')
    expect(hazard.telegraphDuration).toBeGreaterThanOrEqual(gameConfig.hazard.minimumTelegraphSeconds)
  })

  it('uses swept collision and respects the exact combined radius edge', () => {
    const hazard: ProjectileHazard = {
      ...createProjectilesForGate(generatePressurePhrase(6)[0])[0],
      phase: 'lethal', previousPosition: { x: -1, y: 0 }, position: { x: 1, y: 0 },
    }
    expect(projectileHitsPlayer(hazard, { x: 0, y: hazard.radius + gameConfig.playerCollisionRadius })).toBe(true)
    expect(projectileHitsPlayer(hazard, { x: 0, y: hazard.radius + gameConfig.playerCollisionRadius + 0.01 })).toBe(false)
  })
})

describe('multi-opening route play', () => {
  it('selects the containing opening and evaluates that opening rule', () => {
    const gate = generatePressurePhrase(15)[0]
    expect(gate.openings).toHaveLength(2)
    const risk = gate.openings.find((opening) => opening.risk)!
    expect(findGateOpening({ ...gate, z: 0 }, risk.center)?.id).toBe(risk.id)
    expect(getRuleById(risk.ruleId).evaluate(satisfyingVelocity(risk.ruleId))).toBe(true)
  })

  it('awards more score for the smaller risk route', () => {
    const gate = { ...generatePressurePhrase(15)[0], stabilityRequired: 0, z: 0 }
    const safe = gate.openings.find((opening) => !opening.risk)!
    const risk = gate.openings.find((opening) => opening.risk)!
    const run = (opening: GateOpening) => {
      const state = createInitialState('playing', 15)
      state.pendingRuleId = null
      state.projectiles = []
      state.gates[0] = gate
      state.position = { ...opening.center }
      state.velocity = satisfyingVelocity(opening.ruleId)
      stepSimulation(state, 0)
      return state
    }
    const safeRun = run(safe)
    const riskRun = run(risk)
    expect(safeRun.phase).toBe('playing')
    expect(riskRun.phase).toBe('playing')
    expect(riskRun.score).toBeGreaterThan(safeRun.score)
    expect(riskRun.lastScoreBonus).toContain('RISK ROUTE')
  })
})

describe('onboarded rule set', () => {
  it('evaluates equality tolerance, dominance, and sums', () => {
    expect(getRuleById('x-zero').evaluate({ x: gameConfig.equalityEpsilon, y: 4 })).toBe(true)
    expect(getRuleById('x-zero').evaluate({ x: gameConfig.equalityEpsilon + 0.01, y: 4 })).toBe(false)
    expect(getRuleById('y-zero').evaluate({ x: 4, y: -0.04 })).toBe(true)
    expect(getRuleById('x-dominant').evaluate({ x: -3, y: 2 })).toBe(true)
    expect(getRuleById('y-dominant').evaluate({ x: -2, y: 3 })).toBe(true)
    expect(getRuleById('sum-positive').evaluate({ x: 3, y: -1 })).toBe(true)
    expect(getRuleById('sum-negative').evaluate({ x: -3, y: 1 })).toBe(true)
  })

  it('persists a discovery once without duplicating it', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value) },
    }
    persistDiscoveredRule(storage, 'x-zero')
    persistDiscoveredRule(storage, 'x-zero')
    expect(readDiscoveredRules(storage)).toEqual(['x-zero'])
    expect(values.has(RULE_DISCOVERY_KEY)).toBe(true)
  })
})

describe('prediction and conservative validation', () => {
  it('predicts the same bounded horizon for the same state', () => {
    const first = predictTrajectory({ x: 1, y: -1 }, { x: 2, y: 0.5 })
    expect(first).toEqual(predictTrajectory({ x: 1, y: -1 }, { x: 2, y: 0.5 }))
    expect(first).toHaveLength(gameConfig.trajectorySamples)
    expect(first.at(-1)?.x).toBeCloseTo(1 + 2 * gameConfig.positionScale * gameConfig.trajectorySeconds)
  })

  it('falls back to an authored hazard-free phrase when no opening is reachable', () => {
    const generated = generatePressurePhrase(15)
    const impossible: GateBlueprint[] = generated.map((gate) => ({
      ...gate,
      hazardPattern: 'diagonal-pair',
      openings: gate.openings.map((opening) => ({ ...opening, center: { x: 20, y: 20 } })),
    }))
    const result = ensureSolvablePhrase(impossible, 15)
    expect(result.usedFallback).toBe(true)
    expect(result.gates.every((gate) => gate.hazardPattern === null)).toBe(true)
    expect(result.gates.every((gate) => gate.openings.some((opening) => !opening.risk))).toBe(true)
  })
})
