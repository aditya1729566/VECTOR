import { gameConfig } from './config'
import type { GateRule, GateRuleId, Vector2 } from './types'

const fixed = (number: number) => Math.abs(number) < 0.005 ? '0.00' : number.toFixed(2)

export const allGateRules: readonly GateRule[] = [
  {
    id: 'x-positive', display: 'x > 0', category: 'sign', component: 'x', direction: 1,
    explanation: 'Horizontal velocity must point right.', examples: ['(+2, -1)  PASS', '(-1, +3)  FAIL'],
    introducedAt: 0, routeVector: { x: 1, y: 0 }, evaluate: ({ x }) => x > 0,
    explain: ({ x }) => `x was ${fixed(x)}; cross with rightward velocity.`,
  },
  {
    id: 'y-positive', display: 'y > 0', category: 'sign', component: 'y', direction: 1,
    explanation: 'Vertical velocity must point up.', examples: ['(-1, +2)  PASS', '(+3, -1)  FAIL'],
    introducedAt: 1, routeVector: { x: 0, y: 1 }, evaluate: ({ y }) => y > 0,
    explain: ({ y }) => `y was ${fixed(y)}; cross with upward velocity.`,
  },
  {
    id: 'x-negative', display: 'x < 0', category: 'sign', component: 'x', direction: -1,
    explanation: 'Horizontal velocity must point left.', examples: ['(-2, +1)  PASS', '(+1, -3)  FAIL'],
    introducedAt: 2, routeVector: { x: -1, y: 0 }, evaluate: ({ x }) => x < 0,
    explain: ({ x }) => `x was ${fixed(x)}; cross with leftward velocity.`,
  },
  {
    id: 'y-negative', display: 'y < 0', category: 'sign', component: 'y', direction: -1,
    explanation: 'Vertical velocity must point down.', examples: ['(+1, -2)  PASS', '(-3, +1)  FAIL'],
    introducedAt: 3, routeVector: { x: 0, y: -1 }, evaluate: ({ y }) => y < 0,
    explain: ({ y }) => `y was ${fixed(y)}; cross with downward velocity.`,
  },
  {
    id: 'x-zero', display: `x = 0 ±${gameConfig.equalityEpsilon.toFixed(2)}`, category: 'equality', component: 'x',
    explanation: 'Brake horizontal velocity into the displayed tolerance.', examples: ['(+0.08, +2)  PASS', '(+0.40, -1)  FAIL'],
    introducedAt: 5, epsilon: gameConfig.equalityEpsilon, routeVector: { x: 0, y: 0 },
    evaluate: ({ x }) => Math.abs(x) <= gameConfig.equalityEpsilon,
    explain: ({ x }) => `|x| was ${fixed(Math.abs(x))}; required at most ${gameConfig.equalityEpsilon.toFixed(2)}.`,
  },
  {
    id: 'y-zero', display: `y = 0 ±${gameConfig.equalityEpsilon.toFixed(2)}`, category: 'equality', component: 'y',
    explanation: 'Brake vertical velocity into the displayed tolerance.', examples: ['(+2, -0.08)  PASS', '(-1, +0.40)  FAIL'],
    introducedAt: 8, epsilon: gameConfig.equalityEpsilon, routeVector: { x: 0, y: 0 },
    evaluate: ({ y }) => Math.abs(y) <= gameConfig.equalityEpsilon,
    explain: ({ y }) => `|y| was ${fixed(Math.abs(y))}; required at most ${gameConfig.equalityEpsilon.toFixed(2)}.`,
  },
  {
    id: 'x-dominant', display: '|x| > |y|', category: 'dominance',
    explanation: 'Horizontal speed magnitude must exceed vertical speed.', examples: ['(+3, -1)  PASS', '(+1, -2)  FAIL'],
    introducedAt: 11, routeVector: { x: 1, y: 0 }, evaluate: ({ x, y }) => Math.abs(x) > Math.abs(y),
    explain: ({ x, y }) => `|x| was ${fixed(Math.abs(x))}; |y| was ${fixed(Math.abs(y))}.`,
  },
  {
    id: 'y-dominant', display: '|y| > |x|', category: 'dominance',
    explanation: 'Vertical speed magnitude must exceed horizontal speed.', examples: ['(-1, +3)  PASS', '(-2, +1)  FAIL'],
    introducedAt: 13, routeVector: { x: 0, y: 1 }, evaluate: ({ x, y }) => Math.abs(y) > Math.abs(x),
    explain: ({ x, y }) => `|y| was ${fixed(Math.abs(y))}; |x| was ${fixed(Math.abs(x))}.`,
  },
  {
    id: 'sum-positive', display: 'x + y > 0', category: 'sum',
    explanation: 'The two velocity components must add to a positive value.', examples: ['(+3, -1) = +2  PASS', '(-3, +1) = -2  FAIL'],
    introducedAt: 15, routeVector: { x: 0.707, y: 0.707 }, evaluate: ({ x, y }) => x + y > 0,
    explain: ({ x, y }) => `x + y was ${fixed(x + y)}; required a positive sum.`,
  },
  {
    id: 'sum-negative', display: 'x + y < 0', category: 'sum',
    explanation: 'The two velocity components must add to a negative value.', examples: ['(-3, +1) = -2  PASS', '(+3, -1) = +2  FAIL'],
    introducedAt: 17, routeVector: { x: -0.707, y: -0.707 }, evaluate: ({ x, y }) => x + y < 0,
    explain: ({ x, y }) => `x + y was ${fixed(x + y)}; required a negative sum.`,
  },
]

export const gateRules = allGateRules.slice(0, 4)
const rulesById = new Map(allGateRules.map((rule) => [rule.id, rule]))

export function getGateRule(index: number): GateRule {
  return gateRules[index % gateRules.length]
}

export function getRuleById(id: GateRuleId): GateRule {
  return rulesById.get(id) ?? allGateRules[0]
}

export function availableRuleIds(gateIndex: number): GateRuleId[] {
  return allGateRules.filter((rule) => rule.introducedAt <= gateIndex).map((rule) => rule.id)
}
