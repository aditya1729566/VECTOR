import { gameConfig, pressurePlateaus } from './config'
import type { GateBlueprint, GateInstance, HazardPatternId, ProjectileHazard, Vector2 } from './types'

const labels: readonly ProjectileHazard['label'][] = ['HOT TAKE', 'SOURCE?', 'MIC CHECK']

function projectile(
  gate: GateBlueprint | GateInstance,
  sequence: number,
  pattern: HazardPatternId,
  start: Vector2,
  velocity: Vector2,
  delay = 0,
): ProjectileHazard {
  const seed = (Math.imul(gate.index + 1, 0x45d9f3b) ^ Math.imul(sequence + 3, 0x27d4eb2d)) >>> 0
  return {
    id: gate.index * 16 + sequence,
    seed,
    gateIndex: gate.index,
    pattern,
    label: labels[seed % labels.length],
    start: { ...start },
    position: { ...start },
    previousPosition: { ...start },
    velocity: { ...velocity },
    radius: gameConfig.hazard.projectileRadius,
    telegraphDuration: gameConfig.hazard.telegraphSeconds + delay,
    lethalDuration: gameConfig.hazard.lethalSeconds,
    age: 0,
    phase: 'telegraph',
    nearMissAwarded: false,
  }
}

export function hazardPatternForGate(gateIndex: number): HazardPatternId | null {
  if (gateIndex < gameConfig.hazard.firstGate || (gateIndex - gameConfig.hazard.firstGate) % 2 !== 0) return null
  if (gateIndex < 10) return 'horizontal-sweep'
  return (['diagonal-pair', 'pulse-volley', 'horizontal-sweep'] as const)[Math.floor(gateIndex / 2) % 3]
}

export function clampHazardLabel(position: Vector2): Vector2 {
  return {
    x: Math.min(5.45, Math.max(-5.45, position.x)),
    y: Math.min(1.6, Math.max(-2.2, position.y)),
  }
}

export function clampHazardLinePoint(position: Vector2): Vector2 {
  return {
    x: Math.min(6.35, Math.max(-6.35, position.x)),
    y: Math.min(1.75, Math.max(-2.4, position.y)),
  }
}

export function createProjectilesForGate(gate: GateBlueprint | GateInstance): ProjectileHazard[] {
  if (!gate.hazardPattern) return []
  const side = gate.index % 2 === 0 ? 1 : -1
  const minimumRouteY = Math.min(...gate.openings.map((opening) => opening.center.y - opening.halfHeight))
  const maximumRouteY = Math.max(...gate.openings.map((opening) => opening.center.y + opening.halfHeight))
  const laneGap = 0.52
  const upperLane = Math.min(gameConfig.boundaryY - 0.25, maximumRouteY + laneGap)
  const lowerLane = Math.max(-gameConfig.boundaryY + 0.25, minimumRouteY - laneGap)
  const lane = side > 0 ? upperLane : lowerLane
  const speed = gameConfig.hazard.projectileSpeed

  if (gate.hazardPattern === 'horizontal-sweep') {
    return [projectile(gate, 0, gate.hazardPattern, { x: -8 * side, y: lane }, { x: speed * side, y: 0 })]
  }
  if (gate.hazardPattern === 'diagonal-pair') {
    return [
      projectile(gate, 0, gate.hazardPattern, { x: -8, y: upperLane }, { x: gameConfig.hazard.diagonalSpeed, y: 0.08 }),
      projectile(gate, 1, gate.hazardPattern, { x: 8, y: lowerLane }, { x: -gameConfig.hazard.diagonalSpeed, y: -0.08 }, 0.12),
    ]
  }
  return [0, 1, 2].map((index) => projectile(
    gate,
    index,
    gate.hazardPattern!,
    { x: index % 2 === 0 ? -8 : 8, y: index === 1 ? lowerLane : upperLane + index * 0.12 },
    { x: (index % 2 === 0 ? 1 : -1) * speed, y: 0 },
    index * 0.28,
  ))
}

export function positionProjectileAtAge(projectile: ProjectileHazard, age: number): Vector2 {
  const lethalAge = Math.max(0, age - projectile.telegraphDuration)
  return {
    x: projectile.start.x + projectile.velocity.x * lethalAge,
    y: projectile.start.y + projectile.velocity.y * lethalAge,
  }
}

export function updateProjectile(projectile: ProjectileHazard, dt: number): void {
  projectile.previousPosition.x = projectile.position.x
  projectile.previousPosition.y = projectile.position.y
  projectile.age += dt
  const lethalAge = Math.max(0, projectile.age - projectile.telegraphDuration)
  projectile.position.x = projectile.start.x + projectile.velocity.x * lethalAge
  projectile.position.y = projectile.start.y + projectile.velocity.y * lethalAge
  projectile.phase = projectile.age < projectile.telegraphDuration
    ? 'telegraph'
    : projectile.age <= projectile.telegraphDuration + projectile.lethalDuration
      ? 'lethal'
      : 'expired'
}

function distanceToSegment(point: Vector2, start: Vector2, end: Vector2): number {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) return Math.hypot(point.x - start.x, point.y - start.y)
  const amount = Math.min(1, Math.max(0, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared))
  return Math.hypot(point.x - (start.x + dx * amount), point.y - (start.y + dy * amount))
}

export function projectileDistanceToPlayer(projectile: ProjectileHazard, player: Vector2): number {
  return distanceToSegment(player, projectile.previousPosition, projectile.position)
}

export function projectileHitsPlayer(projectile: ProjectileHazard, player: Vector2): boolean {
  return projectile.phase === 'lethal' &&
    projectileDistanceToPlayer(projectile, player) <= projectile.radius + gameConfig.playerCollisionRadius
}

export function projectileScheduleLeavesPath(
  gate: GateBlueprint,
  entry: Vector2,
  destination: Vector2,
): boolean {
  const projectiles = createProjectilesForGate(gate)
  if (projectiles.length === 0) return true
  const plateau = [...pressurePlateaus].reverse().find((candidate) => gate.index >= candidate.startGate) ?? pressurePlateaus[0]
  const travelTime = gate.spacing / plateau.worldSpeed
  const samples = Math.ceil(travelTime / 0.05)
  for (let sample = 0; sample <= samples; sample += 1) {
    const time = travelTime * sample / samples
    const player = {
      x: entry.x + (destination.x - entry.x) * sample / samples,
      y: entry.y + (destination.y - entry.y) * sample / samples,
    }
    for (const hazard of projectiles) {
      if (time < hazard.telegraphDuration || time > hazard.telegraphDuration + hazard.lethalDuration) continue
      const position = positionProjectileAtAge(hazard, time)
      if (Math.hypot(position.x - player.x, position.y - player.y) <= hazard.radius + gameConfig.playerCollisionRadius + 0.18) return false
    }
  }
  return true
}
