import { describe, expect, it } from 'vitest'
import { gameConfig, pressurePlateaus } from './config'
import {
  ensureSolvablePhrase,
  generatePressurePhrase,
  getPressurePlateau,
  isPhraseSolvable,
} from './difficulty'
import { applyInput, createInitialState, gateContainsPosition, stepSimulation } from './simulation'
import { getRuleById } from './rules'
import type { GateBlueprint, GateInstance } from './types'

describe('VECTOR PRESSURE director', () => {
  it('generates identical phrases for the same gate index and entry center', () => {
    expect(generatePressurePhrase(25, { x: 0.4, y: -0.2 })).toEqual(
      generatePressurePhrase(25, { x: 0.4, y: -0.2 }),
    )
  })

  it('escalates in plateaus without exceeding fairness caps', () => {
    const profiles = Array.from({ length: 160 }, (_, index) => getPressurePlateau(index))
    expect(new Set(profiles.map((profile) => profile.id)).size).toBe(pressurePlateaus.length)
    profiles.forEach((profile) => {
      expect(profile.worldSpeed).toBeLessThanOrEqual(gameConfig.caps.worldSpeed)
      expect(profile.spacing).toBeGreaterThanOrEqual(gameConfig.caps.minSpacing)
      expect(profile.halfWidth).toBeGreaterThanOrEqual(gameConfig.caps.minHalfWidth)
      expect(profile.halfHeight).toBeGreaterThanOrEqual(gameConfig.caps.minHalfHeight)
      expect(profile.stabilityMax).toBeLessThanOrEqual(gameConfig.caps.maxStabilitySeconds)
    })
  })

  it('builds alternating authored sign phrases', () => {
    const phrase = generatePressurePhrase(15)
    expect(phrase).toHaveLength(5)
    phrase.slice(1).forEach((gate, index) => expect(gate.ruleId).not.toBe(phrase[index].ruleId))
    expect(new Set(phrase.map((gate) => gate.ruleId)).size).toBeGreaterThanOrEqual(3)
  })

  it('couples a positive x rule to a following gate at or to the right', () => {
    const phrase = generatePressurePhrase(15)
    const index = phrase.findIndex((gate, gateIndex) => gate.ruleId === 'x-positive' && gateIndex < phrase.length - 1)
    expect(index).toBeGreaterThanOrEqual(0)
    expect(phrase[index + 1].center.x).toBeGreaterThanOrEqual(phrase[index].center.x)
  })

  it('validates generated phrases and falls back for impossible geometry', () => {
    const valid = generatePressurePhrase(25)
    expect(isPhraseSolvable(valid)).toBe(true)
    const impossible: GateBlueprint[] = valid.map((gate, index) => ({
      ...gate,
      center: { x: index % 2 === 0 ? -6 : 6, y: 0 },
      halfWidth: 1,
      halfHeight: 1,
      spacing: 1,
    }))
    const result = ensureSolvablePhrase(impossible, 25)
    expect(result.usedFallback).toBe(true)
    expect(isPhraseSolvable(result.gates)).toBe(true)
  })
})

describe('pressure gate evaluation', () => {
  it('uses each gate center and aperture for collision', () => {
    const gate: GateInstance = {
      ...generatePressurePhrase(15)[0],
      center: { x: 2, y: -1 },
      halfWidth: 1.5,
      halfHeight: 0.8,
      z: 0,
    }
    expect(gateContainsPosition(gate, { x: 3.4, y: -0.3 })).toBe(true)
    expect(gateContainsPosition(gate, { x: 0.4, y: -1 })).toBe(false)
    expect(gateContainsPosition(gate, { x: 2, y: -0.1 })).toBe(false)
  })

  it('passes after holding a valid sign through the stability window', () => {
    const state = createInitialState('playing')
    state.gates[0] = {
      ...state.gates[0],
      ruleId: 'x-positive',
      center: { x: 0, y: 0 },
      halfWidth: 5,
      halfHeight: 3,
      stabilityRequired: 0.25,
      z: -10,
    }
    state.velocity.x = gameConfig.impulse
    stepSimulation(state, 0.26)
    state.gates[0].z = 0
    stepSimulation(state, 0)
    expect(state.phase).toBe('playing')
    expect(state.gateIndex).toBe(1)
    expect(state.score).toBeGreaterThan(gameConfig.score.gateBase + gameConfig.score.stabilityBonus)
  })

  it('distinguishes stability failure from sign failure', () => {
    const stabilityState = createInitialState('playing')
    stabilityState.gates[0] = {
      ...stabilityState.gates[0],
      ruleId: 'x-positive',
      center: { x: 0, y: 0 },
      stabilityRequired: 0.3,
      z: -10,
    }
    stabilityState.velocity.x = gameConfig.impulse
    stepSimulation(stabilityState, 0.1)
    stabilityState.gates[0].z = 0
    stepSimulation(stabilityState, 0)
    expect(stabilityState.deathReason).toContain('FAILED STABILITY')
    expect(stabilityState.deathReason).toContain('0.10s / 0.30s')

    const signState = createInitialState('playing')
    signState.gates[0] = {
      ...signState.gates[0],
      ruleId: 'x-positive',
      center: { x: 0, y: 0 },
      stabilityRequired: 0.3,
      z: 0,
    }
    signState.velocity.x = -gameConfig.impulse
    stepSimulation(signState, 0)
    expect(signState.deathReason).toContain('FAILED SIGN')
  })

  it('defeats a current-rule-only late-tap strategy', () => {
    const state = createInitialState('playing')
    const commandForRule = {
      'x-positive': 'right',
      'x-negative': 'left',
      'y-positive': 'up',
      'y-negative': 'down',
    } as const

    for (let tick = 0; tick < 20_000 && state.phase === 'playing' && state.gateIndex < 20; tick += 1) {
      const activeGate = state.gates[0]
      const rule = getRuleById(activeGate.ruleId)
      const timeToGate = -activeGate.z / getPressurePlateau(state.gateIndex).worldSpeed
      const command = commandForRule[rule.id as keyof typeof commandForRule]
      if (timeToGate < 0.28 && command && !rule.evaluate(state.velocity)) {
        applyInput(state, command)
      }
      stepSimulation(state)
    }

    expect(state.phase).toBe('dead')
    expect(state.gateIndex).toBeLessThan(20)
  })
})
