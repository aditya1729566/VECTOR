import * as THREE from 'three'
import charlieHeadUrl from '../assets/charlie-vector-head-512.png'
import { gameConfig } from './config'
import { clampHazardLabel, clampHazardLinePoint } from './hazards'
import { getRuleById } from './rules'
import type { GateInstance, GateOpening, ProjectileHazard, SimulationState } from './types'

const colors = {
  void: 0x05070a, lattice: 0x2a343b, ion: 0xd7f171, arc: 0x63d8d0,
  fault: 0xff6b5e, white: 0xeef3ed, risk: 0xffc857,
}

type OpeningVisual = {
  group: THREE.Group
  frameMaterial: THREE.MeshBasicMaterial
  bars: [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh]
  markers: THREE.Mesh[]
  ruleSprite: THREE.Sprite
  renderedKey: string
}

type GateVisual = {
  group: THREE.Group
  openings: OpeningVisual[]
  stabilityBack: THREE.Mesh
  stabilityFill: THREE.Mesh
}

type HazardVisual = {
  group: THREE.Group
  bolt: THREE.Mesh
  warning: THREE.Line
  warningPositions: Float32Array
  label: THREE.Sprite
  renderedId: number
}

function makeLineMaterial(color: number, opacity: number): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
}

function createCorridor(): THREE.Group {
  const group = new THREE.Group()
  const longitudinal: number[] = []
  const ribs: number[] = []
  for (let x = -8; x <= 8; x += 2) {
    longitudinal.push(x, -4.5, 4, x, -4.5, -84, x, 4.5, 4, x, 4.5, -84)
  }
  for (let y = -4; y <= 4; y += 2) {
    longitudinal.push(-8, y, 4, -8, y, -84, 8, y, 4, 8, y, -84)
  }
  for (let z = 2; z >= -84; z -= 4) {
    ribs.push(-8, -4.5, z, 8, -4.5, z, -8, 4.5, z, 8, 4.5, z)
    ribs.push(-8, -4.5, z, -8, 4.5, z, 8, -4.5, z, 8, 4.5, z)
  }
  const longGeometry = new THREE.BufferGeometry()
  longGeometry.setAttribute('position', new THREE.Float32BufferAttribute(longitudinal, 3))
  group.add(new THREE.LineSegments(longGeometry, makeLineMaterial(colors.lattice, 0.34)))
  const ribGeometry = new THREE.BufferGeometry()
  ribGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ribs, 3))
  const ribLines = new THREE.LineSegments(ribGeometry, makeLineMaterial(colors.lattice, 0.24))
  ribLines.name = 'ribs'
  group.add(ribLines)
  return group
}

function createTextSprite(text: string, color: string, fontSize = 48): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 128
  const context = canvas.getContext('2d')!
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = color
  context.font = `600 ${fontSize}px "IBM Plex Mono", monospace`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, canvas.width / 2, canvas.height / 2)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false }))
  sprite.scale.set(5.2, 1.04, 1)
  return sprite
}

function disposeSprite(sprite: THREE.Sprite): void {
  const material = sprite.material as THREE.SpriteMaterial
  material.map?.dispose()
  material.dispose()
}

function createStars(): THREE.Points {
  const positions: number[] = []
  for (let index = 0; index < 420; index += 1) {
    const angle = index * 2.39996
    const radius = 10 + ((index * 17) % 28)
    positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.58, -((index * 13) % 90))
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color: colors.arc, size: 0.035, transparent: true, opacity: 0.4 }))
}

function createOpeningVisual(frameGeometry: THREE.BoxGeometry, markerGeometry: THREE.OctahedronGeometry): OpeningVisual {
  const group = new THREE.Group()
  const frameMaterial = new THREE.MeshBasicMaterial({
    color: colors.ion, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false,
  })
  const bars: OpeningVisual['bars'] = [
    new THREE.Mesh(frameGeometry, frameMaterial),
    new THREE.Mesh(frameGeometry, frameMaterial),
    new THREE.Mesh(frameGeometry, frameMaterial),
    new THREE.Mesh(frameGeometry, frameMaterial),
  ]
  const markers = [0, 1, 2, 3].map(() => new THREE.Mesh(markerGeometry, frameMaterial))
  const ruleSprite = createTextSprite('', '#d7f171')
  group.add(...bars, ...markers, ruleSprite)
  return { group, frameMaterial, bars, markers, ruleSprite, renderedKey: '' }
}

function createGateVisual(frameGeometry: THREE.BoxGeometry, markerGeometry: THREE.OctahedronGeometry): GateVisual {
  const group = new THREE.Group()
  const openings = Array.from({ length: gameConfig.maxGateOpenings }, () => createOpeningVisual(frameGeometry, markerGeometry))
  const stabilityBack = new THREE.Mesh(frameGeometry, new THREE.MeshBasicMaterial({ color: colors.lattice, transparent: true, opacity: 0.72 }))
  const stabilityFill = new THREE.Mesh(frameGeometry, new THREE.MeshBasicMaterial({ color: colors.arc, transparent: true, opacity: 0.92 }))
  group.add(...openings.map((opening) => opening.group), stabilityBack, stabilityFill)
  return { group, openings, stabilityBack, stabilityFill }
}

function createHazardVisual(boltGeometry: THREE.BoxGeometry): HazardVisual {
  const group = new THREE.Group()
  const bolt = new THREE.Mesh(
    boltGeometry,
    new THREE.MeshBasicMaterial({ color: colors.fault, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  const warningPositions = new Float32Array(6)
  const warningGeometry = new THREE.BufferGeometry()
  warningGeometry.setAttribute('position', new THREE.BufferAttribute(warningPositions, 3))
  const warning = new THREE.Line(warningGeometry, makeLineMaterial(colors.fault, 0.44))
  const label = createTextSprite('', '#ff8b80', 38)
  label.scale.set(2.4, 0.48, 1)
  group.add(warning, bolt, label)
  return { group, bolt, warning, warningPositions, label, renderedId: -1 }
}

export class VectorScene {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(51, 1, 0.1, 130)
  private readonly corridor = createCorridor()
  private readonly frameGeometry = new THREE.BoxGeometry(1, 1, 1)
  private readonly markerGeometry = new THREE.OctahedronGeometry(0.1, 0)
  private readonly boltGeometry = new THREE.BoxGeometry(1, 1, 1)
  private readonly gateVisuals: GateVisual[]
  private readonly hazardVisuals: HazardVisual[]
  private readonly player = new THREE.Group()
  private readonly playerFallback: THREE.Mesh
  private readonly playerHead: THREE.Sprite
  private readonly velocityArcs: [THREE.Mesh, THREE.Mesh]
  private readonly collisionRing: THREE.Mesh
  private readonly arrowGeometry = new THREE.BufferGeometry()
  private readonly arrowPositions = new Float32Array(6)
  private readonly trailGeometry = new THREE.BufferGeometry()
  private readonly trailPositions = new Float32Array(gameConfig.trailLength * 3)
  private readonly routeGeometry = new THREE.BufferGeometry()
  private readonly routePositions = new Float32Array(gameConfig.renderGateCount * 3)
  private readonly trajectoryGeometry = new THREE.BufferGeometry()
  private readonly trajectoryPositions = new Float32Array((gameConfig.trajectorySamples + 1) * 3)
  private readonly arrow: THREE.Line
  private readonly trail: THREE.Line
  private readonly route: THREE.Line
  private readonly trajectory: THREE.Line
  private elapsed = 0
  private reducedMotion = false

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setClearColor(colors.void, 1)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.1
    this.scene.fog = new THREE.FogExp2(colors.void, 0.01)
    this.camera.position.set(0, 0, 12)
    this.camera.lookAt(0, 0, -12)

    this.playerFallback = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), new THREE.MeshBasicMaterial({ color: colors.white }))
    this.playerHead = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }))
    this.playerHead.scale.setScalar(gameConfig.playerVisualScale)
    this.playerHead.visible = false
    this.playerHead.renderOrder = 12
    const arcGeometry = new THREE.TorusGeometry(0.47, 0.018, 6, 18, Math.PI * 0.34)
    this.velocityArcs = [
      new THREE.Mesh(arcGeometry, new THREE.MeshBasicMaterial({ color: colors.arc, transparent: true, opacity: 0.7, depthWrite: false })),
      new THREE.Mesh(arcGeometry, new THREE.MeshBasicMaterial({ color: colors.ion, transparent: true, opacity: 0.62, depthWrite: false })),
    ]
    this.velocityArcs[0].rotation.z = 0.28
    this.velocityArcs[1].rotation.z = Math.PI + 0.28
    this.velocityArcs[0].position.set(-0.06, 0.05, -0.02)
    this.velocityArcs[1].position.set(0.06, -0.05, -0.02)
    this.collisionRing = new THREE.Mesh(
      new THREE.RingGeometry(gameConfig.playerCollisionRadius - 0.012, gameConfig.playerCollisionRadius + 0.012, 48),
      new THREE.MeshBasicMaterial({ color: colors.ion, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }),
    )
    this.collisionRing.visible = false
    this.player.add(...this.velocityArcs, this.collisionRing, this.playerFallback, this.playerHead)
    this.player.position.z = 0.2
    new THREE.TextureLoader().load(charlieHeadUrl, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace
      texture.minFilter = THREE.LinearMipmapLinearFilter
      texture.magFilter = THREE.LinearFilter
      const material = this.playerHead.material as THREE.SpriteMaterial
      material.map = texture
      material.needsUpdate = true
      this.playerHead.visible = true
      this.playerFallback.visible = false
    }, undefined, () => { this.playerFallback.visible = true })

    this.arrowGeometry.setAttribute('position', new THREE.BufferAttribute(this.arrowPositions, 3))
    this.arrow = new THREE.Line(this.arrowGeometry, makeLineMaterial(colors.arc, 0.9))
    this.arrow.position.z = 0.18
    this.trailGeometry.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3))
    this.trailGeometry.setDrawRange(0, 0)
    this.trail = new THREE.Line(this.trailGeometry, makeLineMaterial(colors.arc, 0.48))
    this.trail.position.z = 0.1
    this.routeGeometry.setAttribute('position', new THREE.BufferAttribute(this.routePositions, 3))
    this.routeGeometry.setDrawRange(0, 0)
    this.route = new THREE.Line(this.routeGeometry, makeLineMaterial(colors.arc, 0.3))
    this.trajectoryGeometry.setAttribute('position', new THREE.BufferAttribute(this.trajectoryPositions, 3))
    this.trajectoryGeometry.setDrawRange(0, 0)
    this.trajectory = new THREE.Line(this.trajectoryGeometry, makeLineMaterial(colors.ion, 0.28))
    this.trajectory.position.z = 0.12

    this.gateVisuals = Array.from({ length: gameConfig.renderGateCount }, () => createGateVisual(this.frameGeometry, this.markerGeometry))
    this.hazardVisuals = Array.from({ length: gameConfig.hazard.maxProjectiles }, () => createHazardVisual(this.boltGeometry))
    this.scene.add(
      createStars(), this.corridor, this.route, ...this.gateVisuals.map((visual) => visual.group),
      ...this.hazardVisuals.map((visual) => visual.group), this.player, this.arrow, this.trail, this.trajectory,
    )
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.resize()
  }

  resize(): void {
    const width = Math.max(this.canvas.clientWidth, 1)
    const height = Math.max(this.canvas.clientHeight, 1)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.fov = width / height < 0.8 ? 68 : 51
    this.camera.updateProjectionMatrix()
  }

  private configureOpening(visual: OpeningVisual, opening: GateOpening, gate: GateInstance, order: number): void {
    const hierarchyOpacity = [0.94, 0.58, 0.34][order] ?? 0.22
    const color = opening.risk ? colors.risk : order === 0 ? colors.ion : colors.arc
    visual.group.visible = true
    visual.group.position.set(opening.center.x, opening.center.y, 0)
    visual.frameMaterial.color.setHex(color)
    visual.frameMaterial.opacity = opening.risk
      ? Math.min(1, hierarchyOpacity + 0.06)
      : hierarchyOpacity * (order === 0 ? 0.78 : 0.68)
    const [top, bottom, left, right] = visual.bars
    const width = opening.halfWidth * 2 + 0.34
    const height = opening.halfHeight * 2 + 0.34
    top.position.set(0, opening.halfHeight + 0.11, 0)
    bottom.position.set(0, -opening.halfHeight - 0.11, 0)
    left.position.set(-opening.halfWidth - 0.11, 0, 0)
    right.position.set(opening.halfWidth + 0.11, 0, 0)
    top.scale.set(width, 0.075, 0.075)
    bottom.scale.copy(top.scale)
    left.scale.set(0.075, height, 0.075)
    right.scale.copy(left.scale)
    const corners: readonly [number, number][] = [
      [-opening.halfWidth, opening.halfHeight], [opening.halfWidth, opening.halfHeight],
      [-opening.halfWidth, -opening.halfHeight], [opening.halfWidth, -opening.halfHeight],
    ]
    visual.markers.forEach((marker, index) => marker.position.set(corners[index][0], corners[index][1], 0.1))
    const key = `${gate.index}:${opening.id}:${order}`
    if (visual.renderedKey !== key) {
      visual.group.remove(visual.ruleSprite)
      disposeSprite(visual.ruleSprite)
      const label = order === 0
        ? `${opening.risk ? '◆ RISK ×1.65' : '◇ SAFE'}  ${getRuleById(opening.ruleId).display}`
        : opening.risk ? '◆' : '◇'
      visual.ruleSprite = createTextSprite(label, opening.risk ? '#ffc857' : order === 0 ? '#d7f171' : '#63d8d0', order === 0 ? 38 : 52)
      visual.group.add(visual.ruleSprite)
      visual.renderedKey = key
    }
    ;(visual.ruleSprite.material as THREE.SpriteMaterial).opacity = Math.min(1, hierarchyOpacity + 0.18)
    const depthScale = order === 0 ? Math.min(1.7, Math.max(1, -gate.z / 17)) : 1
    const labelWidth = order === 0 ? Math.min(opening.risk ? 3.4 : 3.1, opening.halfWidth * 2) * depthScale : 0.72
    visual.ruleSprite.scale.set(labelWidth, order === 0 ? 0.62 * depthScale : 0.72, 1)
    visual.ruleSprite.position.set(0, opening.halfHeight + (opening.risk ? 0.52 : 0.43), 0.16)
  }

  private configureGate(visual: GateVisual, gate: GateInstance, order: number, state: SimulationState): void {
    visual.group.visible = true
    visual.group.position.set(0, 0, state.phase === 'intro' ? -18 - order * 19 : gate.z)
    visual.openings.forEach((openingVisual, index) => {
      const opening = gate.openings[index]
      if (opening) this.configureOpening(openingVisual, opening, gate, order)
      else openingVisual.group.visible = false
    })
    const safe = gate.openings.find((opening) => !opening.risk) ?? gate.openings[0]
    const hasStability = gate.stabilityRequired > 0
    visual.stabilityBack.visible = hasStability
    visual.stabilityFill.visible = hasStability
    if (hasStability) {
      const progress = order === 0 ? Math.min(state.stabilityTime / gate.stabilityRequired, 1) : 0
      const meterWidth = Math.min(2.4, safe.halfWidth * 0.95)
      visual.stabilityBack.position.set(safe.center.x, safe.center.y - safe.halfHeight - 0.4, 0.14)
      visual.stabilityBack.scale.set(meterWidth, 0.07, 0.06)
      visual.stabilityFill.position.set(safe.center.x - meterWidth * 0.5 + meterWidth * progress * 0.5, safe.center.y - safe.halfHeight - 0.4, 0.16)
      visual.stabilityFill.scale.set(Math.max(0.001, meterWidth * progress), 0.07, 0.06)
    }
  }

  private configureHazard(visual: HazardVisual, hazard: ProjectileHazard, debug: boolean): void {
    visual.group.visible = hazard.phase !== 'expired'
    const angle = Math.atan2(hazard.velocity.y, hazard.velocity.x)
    visual.bolt.visible = hazard.phase === 'lethal'
    visual.bolt.position.set(hazard.position.x, hazard.position.y, 0.36)
    visual.bolt.rotation.z = angle
    visual.bolt.scale.set(0.9, 0.09, 0.06)
    const directionLength = 18
    const pathStart = clampHazardLinePoint({
      x: hazard.start.x - hazard.velocity.x / Math.max(Math.hypot(hazard.velocity.x, hazard.velocity.y), 0.01) * 2,
      y: hazard.start.y - hazard.velocity.y / Math.max(Math.hypot(hazard.velocity.x, hazard.velocity.y), 0.01) * 2,
    })
    const pathEnd = clampHazardLinePoint({
      x: hazard.start.x + Math.cos(angle) * directionLength,
      y: hazard.start.y + Math.sin(angle) * directionLength,
    })
    visual.warningPositions[0] = pathStart.x
    visual.warningPositions[1] = pathStart.y
    visual.warningPositions[2] = 0.3
    visual.warningPositions[3] = pathEnd.x
    visual.warningPositions[4] = pathEnd.y
    visual.warningPositions[5] = 0.3
    ;(visual.warning.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
    visual.warning.visible = hazard.phase === 'telegraph' || debug
    ;(visual.warning.material as THREE.LineBasicMaterial).opacity = hazard.phase === 'telegraph' ? 0.48 : 0.18
    if (visual.renderedId !== hazard.id) {
      visual.group.remove(visual.label)
      disposeSprite(visual.label)
      visual.label = createTextSprite(hazard.label, '#ff8b80', 36)
      visual.label.scale.set(2.2, 0.44, 1)
      visual.group.add(visual.label)
      visual.renderedId = hazard.id
    }
    visual.label.visible = hazard.phase === 'telegraph'
    const labelPosition = clampHazardLabel({ x: hazard.start.x, y: hazard.start.y + 0.38 })
    visual.label.position.set(labelPosition.x, labelPosition.y, 0.4)
  }

  render(state: SimulationState, delta: number): void {
    this.elapsed += delta
    const drift = state.phase === 'intro' && !this.reducedMotion ? Math.sin(this.elapsed * 0.55) * 0.4 : 0
    const shake = this.reducedMotion ? 0 : state.shake * 0.09
    this.camera.position.x = drift * 0.16 + Math.sin(this.elapsed * 71) * shake
    this.camera.position.y = drift * 0.06 + Math.cos(this.elapsed * 59) * shake
    this.camera.lookAt(drift * 0.08, 0, -12)

    this.player.position.set(state.position.x, state.position.y, 0.2)
    const speed = Math.hypot(state.velocity.x, state.velocity.y)
    const impulseTilt = state.lastInputAge < 0.16
      ? (state.lastInput === 'left' || state.lastInput === 'down' ? -0.12 : 0.12) * (1 - state.lastInputAge / 0.16)
      : 0
    const inversionTilt = state.lastInput === 'invert' && state.lastInputAge < 0.15 ? Math.PI * (1 - state.lastInputAge / 0.15) : 0
    this.player.rotation.z = state.phase === 'dead' ? this.elapsed * 8 : impulseTilt + inversionTilt
    const arcTurn = this.reducedMotion ? 0 : delta * (0.7 + speed * 0.12)
    this.velocityArcs[0].rotation.z += arcTurn
    this.velocityArcs[1].rotation.z -= arcTurn
    this.collisionRing.visible = state.debug.showHazards ||
      ((state.comicCallout === 'CLEAN DODGE' || state.comicCallout === 'TOO CLOSE') && state.comicCalloutAge < 0.22)
    const speedScale = 1 - Math.min(0.14, speed * 0.018)
    const squash = state.lastInputAge < 0.12 ? 0.92 : 1
    this.player.scale.set(speedScale / squash, speedScale * squash * (state.phase === 'dead' ? 0.55 : 1), 1)
    ;(this.playerFallback.material as THREE.MeshBasicMaterial).color.setHex(state.phase === 'dead' ? colors.fault : colors.white)

    this.gateVisuals.forEach((visual, order) => {
      const gate = state.gates[order]
      if (gate) this.configureGate(visual, gate, order, state)
      else visual.group.visible = false
    })
    const visibleGateCount = Math.min(state.gates.length, gameConfig.renderGateCount)
    for (let index = 0; index < visibleGateCount; index += 1) {
      const gate = state.gates[index]
      const safe = gate.openings.find((opening) => !opening.risk) ?? gate.openings[0]
      this.routePositions[index * 3] = safe.center.x
      this.routePositions[index * 3 + 1] = safe.center.y
      this.routePositions[index * 3 + 2] = state.phase === 'intro' ? -18 - index * 19 : gate.z
    }
    ;(this.routeGeometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
    this.routeGeometry.setDrawRange(0, visibleGateCount)

    this.hazardVisuals.forEach((visual, index) => {
      const hazard = state.projectiles[index]
      if (hazard) this.configureHazard(visual, hazard, state.debug.showHazards)
      else visual.group.visible = false
    })

    this.arrowPositions[0] = state.position.x
    this.arrowPositions[1] = state.position.y
    this.arrowPositions[2] = 0
    this.arrowPositions[3] = state.position.x + state.velocity.x * 0.74
    this.arrowPositions[4] = state.position.y + state.velocity.y * 0.74
    this.arrowPositions[5] = 0
    ;(this.arrowGeometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
    state.trail.forEach((point, index) => {
      this.trailPositions[index * 3] = point.x
      this.trailPositions[index * 3 + 1] = point.y
      this.trailPositions[index * 3 + 2] = -0.008 * (state.trail.length - index)
    })
    ;(this.trailGeometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
    this.trailGeometry.setDrawRange(0, state.trail.length)
    this.trajectoryPositions[0] = state.position.x
    this.trajectoryPositions[1] = state.position.y
    this.trajectoryPositions[2] = 0
    state.trajectory.forEach((point, index) => {
      const offset = (index + 1) * 3
      this.trajectoryPositions[offset] = point.x
      this.trajectoryPositions[offset + 1] = point.y
      this.trajectoryPositions[offset + 2] = 0
    })
    ;(this.trajectoryGeometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
    this.trajectoryGeometry.setDrawRange(0, state.trajectory.length + 1)
    const ribs = this.corridor.getObjectByName('ribs')
    if (ribs && state.phase === 'playing') ribs.position.z = (state.tick * 0.08) % 4
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points) {
        geometries.add(object.geometry)
        const objectMaterials = Array.isArray(object.material) ? object.material : [object.material]
        objectMaterials.forEach((material) => materials.add(material))
      }
      if (object instanceof THREE.Sprite) {
        const material = object.material as THREE.SpriteMaterial
        material.map?.dispose()
        materials.add(material)
      }
    })
    geometries.forEach((geometry) => geometry.dispose())
    materials.forEach((material) => material.dispose())
    this.renderer.dispose()
  }
}
