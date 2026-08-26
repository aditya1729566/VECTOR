import type { GateRuleId } from './types'

export const RULE_DISCOVERY_KEY = 'vector.discovered-rules.v1'

export function readDiscoveredRules(storage: Pick<Storage, 'getItem'> | null): GateRuleId[] {
  if (!storage) return []
  try {
    const parsed: unknown = JSON.parse(storage.getItem(RULE_DISCOVERY_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id): id is GateRuleId => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function persistDiscoveredRule(storage: Pick<Storage, 'getItem' | 'setItem'> | null, ruleId: GateRuleId): GateRuleId[] {
  const rules = readDiscoveredRules(storage)
  if (!rules.includes(ruleId)) rules.push(ruleId)
  storage?.setItem(RULE_DISCOVERY_KEY, JSON.stringify(rules))
  return rules
}
