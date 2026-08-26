import { gameConfig } from './config'
import type { Vector2 } from './types'

export function predictTrajectory(position: Vector2, velocity: Vector2, points: Vector2[] = []): Vector2[] {
  points.length = gameConfig.trajectorySamples
  for (let sample = 1; sample <= gameConfig.trajectorySamples; sample += 1) {
    const time = gameConfig.trajectorySeconds * sample / gameConfig.trajectorySamples
    const point = points[sample - 1] ?? { x: 0, y: 0 }
    point.x = position.x + velocity.x * gameConfig.positionScale * time
    point.y = position.y + velocity.y * gameConfig.positionScale * time
    points[sample - 1] = point
  }
  return points
}
