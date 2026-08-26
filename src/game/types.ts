export type Vector2 = { x: number; y: number }
export type RunPhase = 'intro' | 'playing' | 'paused' | 'dead'
export type GateRuleId =
  | 'x-positive' | 'x-negative' | 'y-positive' | 'y-negative'
  | 'x-zero' | 'y-zero'
  | 'x-dominant' | 'y-dominant'
  | 'sum-positive' | 'sum-negative'
export type PressurePlateauId = 'orientation' | 'countersteer' | 'lineahead' | 'compression' | 'vector-lock' | 'vector-state'
export type HazardPatternId = 'horizontal-sweep' | 'diagonal-pair' | 'pulse-volley'
export type ProjectilePhase = 'telegraph' | 'lethal' | 'expired'

export type GateRule = {
  id: GateRuleId
  display: string
  category: 'sign' | 'equality' | 'dominance' | 'sum'
  component?: 'x' | 'y'
  direction?: 1 | -1
  explanation: string
  examples: readonly string[]
  introducedAt: number
  epsilon?: number
  routeVector: Vector2
  evaluate: (velocity: Vector2) => boolean
  explain: (velocity: Vector2) => string
}

export type GateOpening = {
  id: string
  center: Vector2
  halfWidth: number
  halfHeight: number
  ruleId: GateRuleId
  rewardMultiplier: number
  risk: boolean
}

export type PressurePlateau = {
  id: PressurePlateauId
  label: string
  startGate: number
  phraseLength: number
  worldSpeed: number
  spacing: number
  intraPhraseCompression: number
  halfWidth: number
  halfHeight: number
  maxOffsetX: number
  maxOffsetY: number
  stabilityMin: number
  stabilityMax: number
}

export type GateBlueprint = {
  index: number
  ruleId: GateRuleId
  center: Vector2
  halfWidth: number
  halfHeight: number
  spacing: number
  stabilityRequired: number
  plateauId: PressurePlateauId
  phrasePosition: number
  phraseLength: number
  openings: GateOpening[]
  hazardPattern: HazardPatternId | null
}

export type GateInstance = GateBlueprint & { z: number }
export type PhraseResult = { gates: GateBlueprint[]; usedFallback: boolean }

export type ProjectileHazard = {
  id: number
  seed: number
  gateIndex: number
  pattern: HazardPatternId
  label: 'HOT TAKE' | 'SOURCE?' | 'MIC CHECK'
  start: Vector2
  position: Vector2
  previousPosition: Vector2
  velocity: Vector2
  radius: number
  telegraphDuration: number
  lethalDuration: number
  age: number
  phase: ProjectilePhase
  nearMissAwarded: boolean
}

export type DebugState = {
  showHazards: boolean
  invincible: boolean
}

export type SimulationState = {
  tick: number
  phase: RunPhase
  position: Vector2
  velocity: Vector2
  gates: GateInstance[]
  gateIndex: number
  score: number
  combo: number
  bestCombo: number
  highestSpeed: number
  stabilityTime: number
  lastScoreBonus: string | null
  bonusAge: number
  phraseFallbacks: number
  trail: Vector2[]
  flash: number
  shake: number
  deathReason: string | null
  lastInput: string | null
  lastInputAge: number
  projectiles: ProjectileHazard[]
  trajectory: Vector2[]
  nearMisses: number
  comicCallout: string | null
  comicCalloutAge: number
  discoveredRuleIds: GateRuleId[]
  pendingRuleId: GateRuleId | null
  debug: DebugState
}

export type InputCommand = 'up' | 'down' | 'left' | 'right' | 'invert'

export type GatePreview = {
  index: number
  rule: GateRule
  center: Vector2
  halfWidth: number
  halfHeight: number
  z: number
  stabilityRequired: number
  phrasePosition: number
  phraseLength: number
  openings: GateOpening[]
  hazardPattern: HazardPatternId | null
}

export type HudSnapshot = {
  phase: RunPhase
  position: Vector2
  velocity: Vector2
  speed: number
  highestSpeed: number
  gateIndex: number
  gateRule: GateRule
  upcomingGates: GatePreview[]
  pressure: PressurePlateau
  stabilityTime: number
  stabilityRequired: number
  stabilityProgress: number
  score: number
  combo: number
  flash: number
  deathReason: string | null
  lastInput: string | null
  lastInputAge: number
  lastScoreBonus: string | null
  bonusAge: number
  projectiles: ProjectileHazard[]
  trajectory: Vector2[]
  comicCallout: string | null
  comicCalloutAge: number
  pendingRule: GateRule | null
}
