import { describe, expect, it } from 'vitest'
import { gameConfig } from './config'
import { gateRules } from './rules'
import { applyInput, createInitialState, stepSimulation } from './simulation'

describe('velocity simulation', () => {
  it('applies directional impulses and inversion', () => {
    const state = createInitialState('playing')
    applyInput(state, 'right')
    applyInput(state, 'up')
    expect(state.velocity).toEqual({ x: gameConfig.impulse, y: gameConfig.impulse })
    applyInput(state, 'invert')
    expect(state.velocity).toEqual({ x: -gameConfig.impulse, y: -gameConfig.impulse })
  })

  it('clamps velocity magnitude', () => {
    const state = createInitialState('playing')
    for (let index = 0; index < 30; index += 1) applyInput(state, 'right')
    expect(Math.hypot(state.velocity.x, state.velocity.y)).toBeCloseTo(gameConfig.maxVelocity)
  })

  it('evaluates every sign rule', () => {
    const velocity = { x: 2, y: -3 }
    expect(gateRules.map((rule) => rule.evaluate(velocity))).toEqual([true, false, false, true])
  })

  it('is deterministic for the same input stream', () => {
    const run = () => {
      const state = createInitialState('playing')
      for (let tick = 0; tick < 300; tick += 1) {
        if (tick === 4) applyInput(state, 'right')
        if (tick === 80) applyInput(state, 'up')
        if (tick === 160) applyInput(state, 'invert')
        stepSimulation(state)
      }
      return state
    }
    expect(run()).toEqual(run())
  })

  it('reports an understandable boundary death', () => {
    const state = createInitialState('playing')
    state.position.x = gameConfig.boundaryX
    state.velocity.x = 2
    stepSimulation(state, 1)
    expect(state.phase).toBe('dead')
    expect(state.deathReason).toContain('OUT OF BOUNDS')
  })
})
