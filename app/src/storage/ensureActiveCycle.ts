import { repository } from './repository'
import type { Cycle } from './types'

let inFlight: Promise<Cycle> | null = null

const now = () => new Date()

const isExpired = (cycle: Cycle) => {
  const start = new Date(cycle.startAt)
  const end = new Date(cycle.endAt)
  const n = now()
  return n < start || n >= end
}

export const ensureActiveCycle = async (trigger: 'auto' | 'manual' = 'auto'): Promise<Cycle> => {
  if (inFlight) return inFlight
  inFlight = (async () => {
    await repository.getSchemaVersion()
    const current = await repository.getActiveCycle()
    if (current && !isExpired(current) && trigger === 'auto') {
      inFlight = null
      return current
    }
    const next = await repository.rolloverAtomic({ trigger })
    inFlight = null
    return next
  })()
  return inFlight
}
