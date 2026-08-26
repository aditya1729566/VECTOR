import { describe, expect, it } from 'vitest'
import { gameConfig } from './config'
import { generatePressurePhrase, getPressurePlateau, isPhraseSolvable } from './difficulty'
import { clampHazardLabel, hazardPatternForGate } from './hazards'
import { getRuleById } from './rules'
import { applyInput, createInitialState, stepSimulation } from './simulation'
import type { GateRuleId, InputCommand } from './types'

const diamondCenters = [
  { x: 0.55, y: 0 },
  { x: 1.05, y: 0.62 },
  { x: -0.72, y: 0.68 },
  { x: -1.05, y: -0.58 },
]

describe('DIAMOND DRILL opening', () => {
  it('authors the exact deterministic sign route and remains reachable', () => {
    const drill = generatePressurePhrase(0)
    expect(drill.map((gate) => gate.ruleId)).toEqual(['x-positive', 'y-positive', 'x-negative', 'y-negative'])
    expect(drill.map((gate) => gate.center)).toEqual(diamondCenters)
    expect(isPhraseSolvable(drill)).toBe(true)
  })

  it('keeps gate zero forgiving while gates one through three demand position', () => {
    const drill = generatePressurePhrase(0)
    expect(drill[0].halfWidth).toBeGreaterThanOrEqual(4.1)
    expect(drill[0].halfHeight).toBeGreaterThanOrEqual(2.35)
    drill.slice(1).forEach((gate) => expect(Math.hypot(gate.center.x, gate.center.y)).toBeGreaterThan(0.8))
  })

  it('reaches the first decisions inside the intended time bounds', () => {
    const drill = generatePressurePhrase(0)
    const firstTime = gameConfig.initialGateDistance / getPressurePlateau(0).worldSpeed
    expect(firstTime).toBeGreaterThanOrEqual(2.8)
    expect(firstTime).toBeLessThanOrEqual(3.1)
    drill.slice(1).forEach((gate) => {
      const time = gate.spacing / getPressurePlateau(gate.index).worldSpeed
      expect(time).toBeGreaterThan(2.4)
      expect(time).toBeLessThanOrEqual(3.1)
    })
    expect(getPressurePlateau(100).worldSpeed).toBeLessThanOrEqual(gameConfig.caps.worldSpeed)
  })
})

describe('early escalation', () => {
  it('introduces route choice and hazards by gates three and four', () => {
    expect(generatePressurePhrase(3)[0].openings.length).toBeGreaterThan(1)
    expect(hazardPatternForGate(3)).toBeNull()
    expect(hazardPatternForGate(4)).toBe('horizontal-sweep')
  })

  it('moves braking, dominance, and sum rules into the first sixteen gates', () => {
    expect(getRuleById('x-zero').introducedAt).toBe(5)
    expect(getRuleById('y-zero').introducedAt).toBe(8)
    expect(getRuleById('x-dominant').introducedAt).toBe(11)
    expect(getRuleById('sum-positive').introducedAt).toBe(15)
  })

  it('kills a current-rule-only late strategy before gate eight', () => {
    const state = createInitialState('playing', 0, ['x-positive', 'y-positive', 'x-negative', 'y-negative', 'x-zero'])
    const commandForRule: Partial<Record<GateRuleId, InputCommand>> = {
      'x-positive': 'right', 'x-negative': 'left', 'y-positive': 'up', 'y-negative': 'down',
    }
    for (let tick = 0; tick < 12_000 && state.phase === 'playing' && state.gateIndex < 8; tick += 1) {
      const gate = state.gates[0]
      const rule = getRuleById(gate.ruleId)
      const timeToGate = -gate.z / getPressurePlateau(state.gateIndex).worldSpeed
      const command = commandForRule[rule.id]
      if (timeToGate < 0.25 && command && !rule.evaluate(state.velocity)) applyInput(state, command)
      stepSimulation(state)
    }
    expect(state.phase).toBe('dead')
    expect(state.gateIndex).toBeLessThan(8)
  })

  it('clears six gates with deterministic route planning and braking', () => {
    const state = createInitialState('playing', 0, ['x-positive', 'y-positive', 'x-negative', 'y-negative', 'x-zero'])
    const schedule: [number, InputCommand[]][] = [
      [0, ['right']], [3.1, ['left', 'up']], [6.1, ['left', 'down']],
      [9.05, ['right', 'down']], [11.95, ['right', 'up']], [14.9, ['left']],
    ]
    let nextInput = 0
    for (let tick = 0; tick < 2_400 && state.phase === 'playing' && state.gateIndex < 6; tick += 1) {
      if (nextInput < schedule.length && tick * gameConfig.fixedStep >= schedule[nextInput][0]) {
        schedule[nextInput][1].forEach((command) => applyInput(state, command))
        nextInput += 1
      }
      stepSimulation(state)
    }
    expect(state.phase).toBe('playing')
    expect(state.gateIndex).toBeGreaterThanOrEqual(6)
    expect(state.phraseFallbacks).toBe(0)
  })
})

describe('presentation boundaries', () => {
  it('keeps visual scale independent from the smaller collision diameter', () => {
    expect(gameConfig.playerVisualScale).toBeGreaterThan(gameConfig.playerCollisionRadius * 2)
    expect(gameConfig.playerVisualScale).toBeLessThanOrEqual(1.1)
  })

  it('clamps hazard labels away from HUD edges', () => {
    expect(clampHazardLabel({ x: -20, y: 20 })).toEqual({ x: -5.45, y: 1.6 })
    expect(clampHazardLabel({ x: 20, y: -20 })).toEqual({ x: 5.45, y: -2.2 })
  })
})
