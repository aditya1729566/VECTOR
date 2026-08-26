import { gameConfig, pressurePlateaus } from './config'
import { hazardPatternForGate, projectileScheduleLeavesPath } from './hazards'
import { availableRuleIds, getRuleById } from './rules'
import type { GateBlueprint, GateInstance, GateOpening, GateRuleId, PhraseResult, PressurePlateau, Vector2 } from './types'

const TEACHING_SEQUENCE: readonly GateRuleId[] = [
  'x-positive', 'y-positive', 'x-negative', 'y-negative', 'x-positive', 'y-negative',
]

const PHRASE_TEMPLATES: readonly (readonly GateRuleId[])[] = [
  ['x-positive', 'y-negative', 'x-negative', 'y-positive', 'x-positive', 'y-negative'],
  ['y-positive', 'x-negative', 'y-negative', 'x-positive', 'y-positive', 'x-negative'],
  ['x-negative', 'y-positive', 'x-positive', 'y-negative', 'x-negative', 'y-positive'],
  ['y-negative', 'x-positive', 'x-negative', 'y-positive', 'y-negative', 'x-positive'],
]

const RULE_INTRODUCTIONS = new Map<number, GateRuleId>([
  [5, 'x-zero'], [8, 'y-zero'], [11, 'x-dominant'], [13, 'y-dominant'], [15, 'sum-positive'], [17, 'sum-negative'],
])

const DIAMOND_CENTERS: readonly Vector2[] = [
  { x: 0.55, y: 0 },
  { x: 1.05, y: 0.62 },
  { x: -0.72, y: 0.68 },
  { x: -1.05, y: -0.58 },
]

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

function mix32(value: number): number {
  let mixed = value | 0
  mixed ^= mixed >>> 16
  mixed = Math.imul(mixed, 0x7feb352d)
  mixed ^= mixed >>> 15
  mixed = Math.imul(mixed, 0x846ca68b)
  return (mixed ^ (mixed >>> 16)) >>> 0
}

function deterministicUnit(index: number, salt: number): number {
  return mix32(gameConfig.pressureSeed ^ Math.imul(index + 1, 0x9e3779b1) ^ salt) / 0xffffffff
}

export function getPressurePlateau(gateIndex: number): PressurePlateau {
  for (let index = pressurePlateaus.length - 1; index >= 0; index -= 1) {
    if (gateIndex >= pressurePlateaus[index].startGate) return pressurePlateaus[index]
  }
  return pressurePlateaus[0]
}

function sequenceForPhrase(startIndex: number, length: number): GateRuleId[] {
  if (startIndex < TEACHING_SEQUENCE.length) {
    return Array.from({ length }, (_, offset) => {
      const gateIndex = startIndex + offset
      return RULE_INTRODUCTIONS.get(gateIndex) ?? TEACHING_SEQUENCE[gateIndex % TEACHING_SEQUENCE.length]
    })
  }
  if (startIndex === 15) {
    const lineAhead: GateRuleId[] = ['sum-positive', 'x-negative', 'sum-negative', 'x-positive', 'x-dominant']
    return lineAhead.slice(0, length)
  }
  const template = PHRASE_TEMPLATES[mix32(startIndex + gameConfig.pressureSeed) % PHRASE_TEMPLATES.length]
  const rotation = mix32(startIndex * 17) % template.length
  return Array.from({ length }, (_, offset) => {
    const gateIndex = startIndex + offset
    const introduction = RULE_INTRODUCTIONS.get(gateIndex)
    if (introduction) return introduction
    const available = availableRuleIds(gateIndex)
    if (gateIndex >= 12 && gateIndex % 7 === 2) return available[mix32(gateIndex) % available.length]
    return template[(rotation + offset) % template.length]
  })
}

function nextCoupledCenter(center: Vector2, ruleId: GateRuleId, profile: PressurePlateau, gateIndex: number): Vector2 {
  if (profile.maxOffsetX === 0 && profile.maxOffsetY === 0) return { x: 0, y: 0 }
  const route = getRuleById(ruleId).routeVector
  const orthogonal = deterministicUnit(gateIndex, 0x45d9f3b) * 2 - 1
  const next = {
    x: center.x + route.x * Math.min(1.25, profile.maxOffsetX * 0.52) + orthogonal * Math.min(0.18, profile.maxOffsetX * 0.08),
    y: center.y + route.y * Math.min(0.82, profile.maxOffsetY * 0.58) + orthogonal * Math.min(0.14, profile.maxOffsetY * 0.08),
  }
  return {
    x: clamp(next.x, -profile.maxOffsetX, profile.maxOffsetX),
    y: clamp(next.y, -profile.maxOffsetY, profile.maxOffsetY),
  }
}

function createOpenings(
  index: number,
  center: Vector2,
  halfWidth: number,
  halfHeight: number,
  ruleId: GateRuleId,
): GateOpening[] {
  const multi = index >= gameConfig.openings.firstMultiGate &&
    (index - gameConfig.openings.firstMultiGate) % gameConfig.openings.frequency === 0
  if (!multi) {
    return [{ id: `${index}-safe`, center: { ...center }, halfWidth, halfHeight, ruleId, rewardMultiplier: 1, risk: false }]
  }

  const side = index % 2 === 0 ? 1 : -1
  const safeCenter = {
    x: clamp(center.x, -gameConfig.boundaryX + 2.25, gameConfig.boundaryX - 2.25),
    y: clamp(center.y, -gameConfig.boundaryY + 1.55, gameConfig.boundaryY - 1.55),
  }
  const safe: GateOpening = {
    id: `${index}-safe`, center: safeCenter, halfWidth: Math.min(2.25, halfWidth), halfHeight: Math.min(1.55, halfHeight),
    ruleId, rewardMultiplier: 1, risk: false,
  }
  const available = availableRuleIds(index).filter((candidate) => candidate !== ruleId)
  const riskRule = available[mix32(index + 91) % available.length] ?? ruleId
  const riskCenter = {
    x: clamp(safeCenter.x + side * gameConfig.openings.routeSeparationX, -gameConfig.boundaryX + 1.3, gameConfig.boundaryX - 1.3),
    y: clamp(safeCenter.y + (index % 4 < 2 ? 1 : -1) * gameConfig.openings.routeSeparationY, -gameConfig.boundaryY + 0.95, gameConfig.boundaryY - 0.95),
  }
  const risk: GateOpening = {
    id: `${index}-risk`, center: riskCenter,
    halfWidth: safe.halfWidth * gameConfig.openings.riskScale,
    halfHeight: safe.halfHeight * gameConfig.openings.riskScale,
    ruleId: riskRule, rewardMultiplier: gameConfig.openings.riskRewardMultiplier, risk: true,
  }
  return [safe, risk]
}

function buildGate(index: number, phrasePosition: number, phraseLength: number, center: Vector2, ruleId: GateRuleId): GateBlueprint {
  const profile = getPressurePlateau(index)
  const apertureScale = 1 - deterministicUnit(index, 0x27d4eb2d) * gameConfig.apertureVariance
  const halfWidth = Math.max(gameConfig.caps.minHalfWidth, profile.halfWidth * apertureScale)
  const halfHeight = Math.max(gameConfig.caps.minHalfHeight, profile.halfHeight * apertureScale)
  const stabilityRange = profile.stabilityMax - profile.stabilityMin
  const stabilityRequired = profile.stabilityMin > 0
    ? profile.stabilityMin + deterministicUnit(index, 0x165667b1) * stabilityRange
    : 0
  const openings = createOpenings(index, center, halfWidth, halfHeight, ruleId)
  const primary = openings.find((opening) => !opening.risk) ?? openings[0]
  return {
    index, ruleId: primary.ruleId, center: { ...primary.center }, halfWidth: primary.halfWidth, halfHeight: primary.halfHeight,
    spacing: Math.max(gameConfig.caps.minSpacing, profile.spacing - phrasePosition * profile.intraPhraseCompression),
    stabilityRequired: Math.min(stabilityRequired, gameConfig.caps.maxStabilitySeconds),
    plateauId: profile.id, phrasePosition, phraseLength, openings, hazardPattern: hazardPatternForGate(index),
  }
}

export function generatePressurePhrase(startIndex: number, entryCenter: Vector2 = { x: 0, y: 0 }): GateBlueprint[] {
  const phraseProfile = getPressurePlateau(startIndex)
  const sequence = sequenceForPhrase(startIndex, phraseProfile.phraseLength)
  const gates: GateBlueprint[] = []
  let center = {
    x: clamp(entryCenter.x, -phraseProfile.maxOffsetX, phraseProfile.maxOffsetX),
    y: clamp(entryCenter.y, -phraseProfile.maxOffsetY, phraseProfile.maxOffsetY),
  }
  sequence.forEach((ruleId, phrasePosition) => {
    const index = startIndex + phrasePosition
    const profile = getPressurePlateau(index)
    center = index < DIAMOND_CENTERS.length
      ? { ...DIAMOND_CENTERS[index] }
      : { x: clamp(center.x, -profile.maxOffsetX, profile.maxOffsetX), y: clamp(center.y, -profile.maxOffsetY, profile.maxOffsetY) }
    const gate = buildGate(index, phrasePosition, sequence.length, center, ruleId)
    gates.push(gate)
    center = nextCoupledCenter(gate.center, gate.ruleId, profile, index)
  })
  return gates
}

function openingIsReachable(gate: GateBlueprint, opening: GateOpening, previousCenter: Vector2, previousOpening: GateOpening): boolean {
  const profile = getPressurePlateau(gate.index)
  if (Math.abs(opening.center.x) + opening.halfWidth > gameConfig.boundaryX) return false
  if (Math.abs(opening.center.y) + opening.halfHeight > gameConfig.boundaryY) return false
  const travelTime = gate.spacing / profile.worldSpeed
  const dynamicReach = gameConfig.maxVelocity * gameConfig.positionScale * travelTime * gameConfig.solverReachFraction
  if (Math.abs(opening.center.x - previousCenter.x) > previousOpening.halfWidth + opening.halfWidth + dynamicReach) return false
  if (Math.abs(opening.center.y - previousCenter.y) > previousOpening.halfHeight + opening.halfHeight + dynamicReach) return false
  return projectileScheduleLeavesPath(gate, previousCenter, opening.center)
}

export function isPhraseSolvable(phrase: readonly GateBlueprint[], entryCenter: Vector2 = { x: 0, y: 0 }): boolean {
  let previousCenter = entryCenter
  let previousOpening: GateOpening = {
    id: 'entry', center: entryCenter, halfWidth: gameConfig.caps.minHalfWidth, halfHeight: gameConfig.caps.minHalfHeight,
    ruleId: 'x-positive', rewardMultiplier: 1, risk: false,
  }
  let previousRuleId: GateRuleId | null = null

  for (const gate of phrase) {
    const profile = getPressurePlateau(gate.index)
    if (gate.spacing < gameConfig.caps.minSpacing || profile.worldSpeed > gameConfig.caps.worldSpeed) return false
    const travelTime = gate.spacing / profile.worldSpeed
    if (gate.stabilityRequired > travelTime - gameConfig.solverReactionReserveSeconds) return false
    const reachable = gate.openings.find((opening) => openingIsReachable(gate, opening, previousCenter, previousOpening))
    if (!reachable) return false

    if (previousRuleId) {
      const route = getRuleById(previousRuleId).routeVector
      const delta = { x: reachable.center.x - previousCenter.x, y: reachable.center.y - previousCenter.y }
      const routeDot = route.x * delta.x + route.y * delta.y
      if (routeDot < -Math.max(reachable.halfWidth, reachable.halfHeight) - 0.5 && travelTime < gameConfig.solverDirectionRecoverySeconds) return false
    }
    previousCenter = reachable.center
    previousOpening = reachable
    previousRuleId = reachable.ruleId
  }
  return true
}

export function createSafePhrase(startIndex: number, entryCenter: Vector2 = { x: 0, y: 0 }): GateBlueprint[] {
  const profile = getPressurePlateau(startIndex)
  const sequence = sequenceForPhrase(startIndex, profile.phraseLength)
  const center = { x: clamp(entryCenter.x * 0.5, -0.7, 0.7), y: clamp(entryCenter.y * 0.5, -0.4, 0.4) }
  return sequence.map((ruleId, phrasePosition) => {
    const index = startIndex + phrasePosition
    const halfWidth: number = Math.max(4.4, profile.halfWidth)
    const halfHeight: number = Math.max(2.65, profile.halfHeight)
    const opening: GateOpening = { id: `${index}-safe`, center: { ...center }, halfWidth, halfHeight, ruleId, rewardMultiplier: 1, risk: false }
    return {
      index, ruleId, center: { ...center }, halfWidth, halfHeight, spacing: Math.max(30, profile.spacing), stabilityRequired: 0,
      plateauId: profile.id, phrasePosition, phraseLength: sequence.length, openings: [opening], hazardPattern: null,
    }
  })
}

export function ensureSolvablePhrase(phrase: readonly GateBlueprint[], startIndex: number, entryCenter: Vector2 = { x: 0, y: 0 }): PhraseResult {
  if (isPhraseSolvable(phrase, entryCenter)) return { gates: [...phrase], usedFallback: false }
  return { gates: createSafePhrase(startIndex, entryCenter), usedFallback: true }
}

export function generateValidatedPhrase(startIndex: number, entryCenter: Vector2 = { x: 0, y: 0 }): PhraseResult {
  return ensureSolvablePhrase(generatePressurePhrase(startIndex, entryCenter), startIndex, entryCenter)
}

export function createInitialGateQueue(initialIndex = 0): { gates: GateInstance[]; fallbackCount: number } {
  const gates: GateInstance[] = []
  let fallbackCount = 0
  let startIndex = initialIndex
  let entryCenter = { x: 0, y: 0 }
  let z = -gameConfig.initialGateDistance
  while (gates.length < gameConfig.gateQueueTarget) {
    const result = generateValidatedPhrase(startIndex, entryCenter)
    if (result.usedFallback) fallbackCount += 1
    result.gates.forEach((blueprint, index) => {
      if (gates.length > 0 || index > 0) z -= blueprint.spacing
      gates.push({ ...blueprint, z })
    })
    const last = result.gates[result.gates.length - 1]
    entryCenter = last.center
    startIndex = last.index + 1
  }
  return { gates, fallbackCount }
}

export function appendValidatedPhrase(queue: readonly GateInstance[]): { gates: GateInstance[]; usedFallback: boolean } {
  const last = queue[queue.length - 1]
  const startIndex = last ? last.index + 1 : 0
  const entryCenter = last?.center ?? { x: 0, y: 0 }
  const result = generateValidatedPhrase(startIndex, entryCenter)
  let z = last?.z ?? -gameConfig.initialGateDistance
  return {
    gates: result.gates.map((blueprint) => { z -= blueprint.spacing; return { ...blueprint, z } }),
    usedFallback: result.usedFallback,
  }
}
