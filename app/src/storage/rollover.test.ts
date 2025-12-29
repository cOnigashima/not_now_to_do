import Dexie from 'dexie'
import { indexedDB, IDBKeyRange } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Cycle } from './types'

let db: typeof import('./db').db
let repository: typeof import('./repository').repository
let ensureActiveCycle: typeof import('./ensureActiveCycle').ensureActiveCycle

const reset = async () => {
  Dexie.dependencies.indexedDB = indexedDB
  Dexie.dependencies.IDBKeyRange = IDBKeyRange
  db = (await import('./db')).db
  repository = (await import('./repository')).repository
  ensureActiveCycle = (await import('./ensureActiveCycle')).ensureActiveCycle
  await db.delete()
  await db.open()
  await db.ensureSchemaVersion()
}

const pastCycle = (): Cycle => ({
  id: 'old',
  startAt: new Date('2024-01-01').toISOString(),
  endAt: new Date('2024-01-02').toISOString(),
  status: 'active',
  createdAt: new Date('2024-01-01').toISOString(),
})

describe('rolloverAtomic & ensureActiveCycle', () => {
  beforeEach(async () => {
    await reset()
  })

  it('rolloverAtomic closes old, archives, and returns new active', async () => {
    await db.cycles.add(pastCycle())
    const next = await repository.rolloverAtomic({ trigger: 'manual' })
    const active = await repository.getActiveCycle()
    const archive = await db.cycle_archives.get('old')
    expect(next.id).toBeDefined()
    expect(active?.id).toBe(next.id)
    expect(archive?.cycleId).toBe('old')
    const old = await db.cycles.get('old')
    expect(old?.status).toBe('closed')
    expect(old?.closedAt).toBeDefined()
  })

  it('ensureActiveCycle is single-flight for concurrent calls', async () => {
    await db.cycles.add(pastCycle())
    const [c1, c2] = await Promise.all([ensureActiveCycle(), ensureActiveCycle()])
    expect(c1.id).toBe(c2.id)
    const actives = await db.cycles.where('status').equals('active').count()
    expect(actives).toBe(1)
    const archives = await db.cycle_archives.count()
    expect(archives).toBe(1)
  })

  it('getLatestArchive returns the newest by closedAt', async () => {
    await db.cycle_archives.bulkAdd([
      { cycleId: 'c1', closedAt: '2024-01-01T00:00:00Z', skipped: [] },
      { cycleId: 'c2', closedAt: '2024-02-01T00:00:00Z', skipped: [] },
    ])
    const latest = await repository.getLatestArchive()
    expect(latest?.cycleId).toBe('c2')
  })

  it('event log failure does not block rollover', async () => {
    await db.cycles.add(pastCycle())
    const originalAdd = db.events.add.bind(db.events)
    db.events.add = () => {
      throw new Error('log fail')
    }
    const next = await repository.rolloverAtomic({ trigger: 'auto' })
    expect(next.status).toBe('active')
    db.events.add = originalAdd
  })
})
