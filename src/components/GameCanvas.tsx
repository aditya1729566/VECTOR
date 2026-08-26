import { useEffect, useRef } from 'react'
import { GameController } from '../game/GameController'
import { VectorScene } from '../game/VectorScene'

type GameCanvasProps = { controller: GameController }

export function GameCanvas({ controller }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const world = new VectorScene(canvas)
    let animationFrame = 0
    let lastFrame = performance.now()

    const resize = () => world.resize()
    const render = (time: number) => {
      const delta = Math.min((time - lastFrame) / 1000, 0.1)
      lastFrame = time
      controller.update(time)
      world.render(controller.state, delta)
      animationFrame = requestAnimationFrame(render)
    }

    window.addEventListener('resize', resize)
    animationFrame = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(animationFrame)
      window.removeEventListener('resize', resize)
      world.dispose()
    }
  }, [controller])

  return (
    <canvas
      ref={canvasRef}
      className="game-canvas"
      role="img"
      aria-label="A three-dimensional mathematical flight corridor showing the player, velocity trail, boundaries, and approaching rule gate."
    />
  )
}
