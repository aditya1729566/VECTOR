import { gameConfig } from './config'
import { persistDiscoveredRule, readDiscoveredRules } from './onboarding'
import { applyInput, createInitialState, stepSimulation, toHudSnapshot } from './simulation'
import type { GateRuleId, HudSnapshot, InputCommand, SimulationState } from './types'

export class GameController {
  private readonly storage = typeof window === 'undefined' ? null : window.localStorage
  private knownRules(): GateRuleId[] {
    return Array.from(new Set<GateRuleId>([
      'x-positive', 'y-positive', 'x-negative', 'y-negative',
      ...readDiscoveredRules(this.storage),
    ]))
  }

  state: SimulationState = createInitialState('intro', 0, this.knownRules())
  private accumulator = 0
  private lastTime = 0
  private inputQueue: InputCommand[] = []
  private listeners = new Set<(snapshot: HudSnapshot) => void>()
  private lastHudTime = 0

  subscribe(listener: (snapshot: HudSnapshot) => void): () => void {
    this.listeners.add(listener)
    listener(toHudSnapshot(this.state))
    return () => this.listeners.delete(listener)
  }

  start(): void {
    this.state = createInitialState('playing', 0, this.knownRules())
    this.accumulator = 0
    this.emit()
  }

  restart(): void {
    this.start()
  }

  acknowledgeRule(): void {
    const ruleId = this.state.pendingRuleId
    if (!ruleId) return
    this.state.discoveredRuleIds = persistDiscoveredRule(this.storage, ruleId)
    this.state.pendingRuleId = null
    this.accumulator = 0
    this.emit()
  }

  configureDebug(gateIndex: number, showHazards: boolean, invincible: boolean): void {
    if (!import.meta.env.DEV) return
    this.state = createInitialState('playing', Math.max(0, Math.floor(gateIndex)), this.knownRules())
    this.state.debug = { showHazards, invincible }
    this.accumulator = 0
    this.emit()
  }

  togglePause(): void {
    if (this.state.phase === 'playing') this.state.phase = 'paused'
    else if (this.state.phase === 'paused') this.state.phase = 'playing'
    this.accumulator = 0
    this.emit()
  }

  enqueue(command: InputCommand): void {
    if (this.inputQueue.length < 16) this.inputQueue.push(command)
  }

  update(timeMs: number): void {
    if (!this.lastTime) this.lastTime = timeMs
    const frameTime = Math.min((timeMs - this.lastTime) / 1000, 0.1)
    this.lastTime = timeMs

    if (this.state.phase === 'playing') {
      this.accumulator += frameTime
      while (this.accumulator >= gameConfig.fixedStep) {
        const command = this.inputQueue.shift()
        if (command) applyInput(this.state, command)
        stepSimulation(this.state)
        this.accumulator -= gameConfig.fixedStep
      }
    } else {
      this.inputQueue.length = 0
      this.accumulator = 0
    }

    if (timeMs - this.lastHudTime > 50) {
      this.lastHudTime = timeMs
      this.emit()
    }
  }

  resetClock(): void {
    this.lastTime = 0
    this.accumulator = 0
  }

  snapshot(): HudSnapshot {
    return toHudSnapshot(this.state)
  }

  private emit(): void {
    const snapshot = this.snapshot()
    this.listeners.forEach((listener) => listener(snapshot))
  }
}
