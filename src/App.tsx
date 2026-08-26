import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Expand, Maximize, Pause, Play, RotateCcw, X } from 'lucide-react'
import { GameController } from './game/GameController'
import type { HudSnapshot, InputCommand } from './game/types'

const formatVector = (value: number) => {
  const rounded = Math.abs(value) < 0.05 ? 0 : value
  return `${rounded >= 0 ? '+' : ''}${rounded.toFixed(1)}`
}

const GameCanvas = lazy(() => import('./components/GameCanvas').then((module) => ({ default: module.GameCanvas })))

function Key({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return <span className={`key ${wide ? 'key--wide' : ''}`}>{children}</span>
}

export function App() {
  const controller = useMemo(() => {
    const game = new GameController()
    if (import.meta.env.DEV) {
      const query = new URLSearchParams(window.location.search)
      const gate = Number(query.get('vectorGate') ?? 0)
      if (Number.isInteger(gate) && gate > 0) {
        game.configureDebug(gate, query.has('showHazards'), query.has('invincible'))
      }
    }
    return game
  }, [])
  const [hud, setHud] = useState<HudSnapshot>(() => controller.snapshot())
  const [showRuleHelp, setShowRuleHelp] = useState(false)

  useEffect(() => controller.subscribe(setHud), [controller])

  useEffect(() => {
    const commandForKey: Record<string, InputCommand | undefined> = {
      w: 'up',
      arrowup: 'up',
      s: 'down',
      arrowdown: 'down',
      a: 'left',
      arrowleft: 'left',
      d: 'right',
      arrowright: 'right',
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      const isGameKey = commandForKey[key] || key === ' ' || key === 'r' || key === 'escape' || key === 'tab' || key === 'f'
      if (isGameKey) event.preventDefault()

      if (key === 'tab') {
        setShowRuleHelp(true)
        return
      }
      if (key === 'escape') {
        controller.togglePause()
        return
      }
      if (key === 'f') {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => undefined)
        else document.exitFullscreen().catch(() => undefined)
        return
      }
      if (hud.phase === 'intro' && (key === 'enter' || key === ' ')) {
        controller.start()
        return
      }
      if (hud.phase === 'dead' && (key === 'r' || key === ' ')) {
        controller.restart()
        return
      }
      if (key === ' ' && !event.repeat) {
        controller.enqueue('invert')
        return
      }
      const command = commandForKey[key]
      if (command) controller.enqueue(command)
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Tab') setShowRuleHelp(false)
    }
    const onBlur = () => {
      setShowRuleHelp(false)
      if (controller.state.phase === 'playing') controller.togglePause()
      controller.resetClock()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [controller, hud.phase])

  const send = (command: InputCommand) => controller.enqueue(command)
  const rule = hud.gateRule
  const activePreview = hud.upcomingGates[0]
  const nextRules = hud.upcomingGates.slice(1).map((gate) => gate.rule.display).join('  /  ')
  const ruleValid = rule.evaluate(hud.velocity)
  const stabilityStatus = !ruleValid
    ? 'ADJUST VECTOR'
    : hud.stabilityRequired > 0 && hud.stabilityProgress < 1
      ? 'HOLD STEADY'
      : hud.stabilityRequired > 0
        ? 'VECTOR LOCKED'
        : 'VECTOR VALID'

  return (
    <main className={`app app--${hud.phase}`} id="main-content">
      <a className="skip-link" href="#primary-action">Skip to game controls</a>
      <Suspense fallback={<div className="canvas-loading" aria-label="Loading simulation" />}>
        <GameCanvas controller={controller} />
      </Suspense>
      <div className="scanline" aria-hidden="true" />

      <header className="topbar">
        <div className="wordmark" aria-label="VECTOR">
          <span className="wordmark__mark" aria-hidden="true">↗</span>
          VECTOR
        </div>
        <div className="topbar__status">
          <span className="status-dot" aria-hidden="true" />
          VECTOR PRESSURE // 0.3
        </div>
        <button
          className="icon-button"
          type="button"
          aria-label="Toggle fullscreen"
          title="Fullscreen (F)"
          onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()}
        >
          <Maximize aria-hidden="true" size={17} strokeWidth={1.6} />
        </button>
      </header>

      {hud.phase !== 'intro' && (
        <section className="hud" aria-label="Run information">
          <div className="hud__score">
            <span className="hud__label">Score</span>
            <strong>{hud.score.toString().padStart(6, '0')}</strong>
            <span className="hud__round">GATE {String(hud.gateIndex + 1).padStart(2, '0')}</span>
            <span className="hud__pressure">PRESSURE // {hud.pressure.label}</span>
            {hud.lastScoreBonus && hud.bonusAge < 1.2 && <span className="hud__bonus">{hud.lastScoreBonus}</span>}
          </div>
          <div className="hud__rule" aria-live="polite">
            <span className="hud__label">Current condition</span>
            <strong>{rule.display}</strong>
            <span className={`rule-state ${ruleValid && (hud.stabilityRequired === 0 || hud.stabilityProgress >= 1) ? 'rule-state--ready' : ''}`}>
              {stabilityStatus}
            </span>
            {hud.stabilityRequired > 0 && (
              <div className="stability-lock">
                <div className="stability-lock__meta">
                  <span>LOCK</span>
                  <span>{hud.stabilityTime.toFixed(2)} / {hud.stabilityRequired.toFixed(2)}s</span>
                </div>
                <div
                  className="stability-lock__track"
                  role="progressbar"
                  aria-label="Vector stability charge"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(hud.stabilityProgress * 100)}
                >
                  <span style={{ transform: `scaleX(${hud.stabilityProgress})` }} />
                </div>
              </div>
            )}
            <div className="phrase-preview">
              <span>PHRASE {(activePreview?.phrasePosition ?? 0) + 1}/{activePreview?.phraseLength ?? 1}</span>
              <span>NEXT {nextRules || '--'}</span>
            </div>
          </div>
          <div className="hud__combo">
            <span className="hud__label">Chain</span>
            <strong>×{hud.combo + 1}</strong>
          </div>
          <div className="hud__vector">
            <span className="hud__label">Velocity vector</span>
            <strong>({formatVector(hud.velocity.x)}, {formatVector(hud.velocity.y)})</strong>
            <span className="vector-change">
              {hud.lastInputAge < 0.55 ? hud.lastInput?.toUpperCase() : 'LIVE INPUT'}
            </span>
          </div>
          <div className="hud__speed">
            <span className="hud__label">Magnitude</span>
            <div className="speed-readout">
              <strong>{hud.speed.toFixed(2)}</strong>
              <span>|v|</span>
            </div>
            <div className="speed-line" aria-hidden="true">
              <span style={{ transform: `scaleX(${Math.min(hud.speed / 5.8, 1)})` }} />
            </div>
          </div>
        </section>
      )}

      {hud.phase === 'intro' && (
        <section className="intro-panel" aria-labelledby="intro-title">
          <p className="eyebrow">Velocity training // diamond drill</p>
          <h1 id="intro-title">CONTROL<br /><span>THE VECTOR.</span></h1>
          <p className="intro-panel__copy">You do not move the point. You change its velocity. Read the gate, shape the line, survive the crossing.</p>
          <button id="primary-action" className="primary-action" type="button" onClick={() => controller.start()}>
            <Play aria-hidden="true" size={17} fill="currentColor" />
            Enter simulation
            <Key>↵</Key>
          </button>
          <div className="control-legend" aria-label="Controls">
            <div><span>Shape velocity</span><span><Key>W</Key><Key>A</Key><Key>S</Key><Key>D</Key></span></div>
            <div><span>Invert vector</span><Key wide>SPACE</Key></div>
          </div>
        </section>
      )}

      {hud.phase === 'paused' && (
        <section className="overlay" aria-labelledby="pause-title">
          <div className="overlay__index">// HOLD</div>
          <h2 id="pause-title">SIMULATION PAUSED</h2>
          <p>Your vector is frozen at ({formatVector(hud.velocity.x)}, {formatVector(hud.velocity.y)}).</p>
          <div className="overlay__actions">
            <button className="primary-action" type="button" onClick={() => controller.togglePause()}>
              <Play aria-hidden="true" size={17} fill="currentColor" /> Resume
            </button>
            <button className="text-button" type="button" onClick={() => controller.restart()}>
              <RotateCcw aria-hidden="true" size={16} /> Restart
            </button>
          </div>
        </section>
      )}

      {hud.phase === 'dead' && (
        <section className="overlay overlay--death" aria-labelledby="death-title">
          <div className="overlay__index">// VECTOR LOST</div>
          <h2 id="death-title">LINE BROKEN</h2>
          <p className="death-reason">{hud.deathReason}</p>
          <div className="death-stats">
            <span><small>Score</small>{hud.score}</span>
            <span><small>Gates</small>{hud.gateIndex}</span>
            <span><small>Peak</small>{hud.highestSpeed.toFixed(2)}</span>
          </div>
          <button id="primary-action" className="primary-action" type="button" onClick={() => controller.restart()}>
            <RotateCcw aria-hidden="true" size={17} /> Re-enter <Key>R</Key>
          </button>
        </section>
      )}

      {hud.pendingRule && hud.phase === 'playing' && (
        <section className="overlay overlay--rule" aria-labelledby="new-rule-title">
          <div className="overlay__index">// NEW RULE</div>
          <h2 id="new-rule-title">{hud.pendingRule.display}</h2>
          <p>{hud.pendingRule.explanation}</p>
          <div className="rule-examples">
            {hud.pendingRule.examples.map((example) => <code key={example}>{example}</code>)}
          </div>
          <button className="primary-action" type="button" onClick={() => controller.acknowledgeRule()}>
            <Play aria-hidden="true" size={17} fill="currentColor" /> Run it
          </button>
        </section>
      )}

      {hud.comicCallout && hud.comicCalloutAge < 0.9 && (
        <div className={`comic-callout ${hud.phase === 'dead' ? 'comic-callout--fault' : ''}`} aria-live="polite">
          {hud.comicCallout}
        </div>
      )}

      {showRuleHelp && hud.phase === 'playing' && (
        <aside className="rule-help" aria-label="Expanded rule explanation">
          <button type="button" aria-label="Close rule explanation" onClick={() => setShowRuleHelp(false)}>
            <X aria-hidden="true" size={16} />
          </button>
          <span className="hud__label">Rule analysis</span>
          <strong>{rule.display}</strong>
          <p>{rule.explanation}</p>
          <code>{rule.explain(hud.velocity)}</code>
        </aside>
      )}

      {hud.phase === 'playing' && (
        <div className="desktop-hints" aria-hidden="true">
          <span><Key>WASD</Key> impulse</span>
          <span><Key wide>SPACE</Key> invert</span>
          <span><Key>TAB</Key> inspect</span>
          <span><Key>ESC</Key> pause</span>
        </div>
      )}

      <div className="touch-controls" aria-label="Touch game controls">
        <button type="button" aria-label="Increase vertical velocity" onClick={() => send('up')}>W</button>
        <button type="button" aria-label="Decrease horizontal velocity" onClick={() => send('left')}>A</button>
        <button type="button" aria-label="Decrease vertical velocity" onClick={() => send('down')}>S</button>
        <button type="button" aria-label="Increase horizontal velocity" onClick={() => send('right')}>D</button>
        <button className="touch-controls__invert" type="button" aria-label="Invert velocity" onClick={() => send('invert')}>
          <Expand aria-hidden="true" size={18} />
        </button>
        <button className="touch-controls__pause" type="button" aria-label="Pause game" onClick={() => controller.togglePause()}>
          <Pause aria-hidden="true" size={18} />
        </button>
      </div>

      <div className="sr-only" aria-live="assertive">
        {hud.phase === 'dead' ? hud.deathReason : ''}
      </div>
    </main>
  )
}
