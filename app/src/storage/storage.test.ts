import Dexie from 'dexie'
import { indexedDB, IDBKeyRange } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Cycle, Task } from './types'

let db: typeof import('./db').db
let repository: typeof import('./repository').repository
let ensureActiveCycle: typeof import('./ensureActiveCycle').ensureActiveCycle
let debugPing: typeof import('./debug').debugPing
let debugStats: typeof import('./debug').debugStats

const resetDb = async () => {
  await db.delete()
  await db.open()
  await db.ensureSchemaVersion()
}

describe('repository & ensureActiveCycle', () => {
  beforeEach(async () => {
    Dexie.dependencies.indexedDB = indexedDB
    Dexie.dependencies.IDBKeyRange = IDBKeyRange
    db = (await import('./db')).db
    repository = (await import('./repository')).repository
    ensureActiveCycle = (await import('./ensureActiveCycle')).ensureActiveCycle
    debugPing = (await import('./debug')).debugPing
    debugStats = (await import('./debug')).debugStats
    await resetDb()
  })

  it('stores schema version in meta', async () => {
    const version = await repository.getSchemaVersion()
    expect(version).toBe(1)
    const raw = await db.meta.get('schema_version')
    expect(raw?.value).toBe(1)
  })

  it('creates and fetches active cycle once even when called twice', async () => {
    const [c1, c2] = await Promise.all([ensureActiveCycle(), ensureActiveCycle()])
    expect(c1.id).toBe(c2.id)
    const active = await repository.getActiveCycle()
    expect(active?.status).toBe('active')
  })

  it('rolls over expired cycle and archives minimal snapshot', async () => {
    const past: Cycle = {
      id: 'old',
      startAt: new Date('2024-01-01').toISOString(),
      endAt: new Date('2024-01-02').toISOString(),
      status: 'active',
      closedAt: undefined,
      createdAt: new Date('2024-01-01').toISOString(),
    }
    await db.cycles.add(past)

    const next = await ensureActiveCycle()
    expect(next.id).not.toBe(past.id)
    const closed = await db.cycles.get('old')
    expect(closed?.status).toBe('closed')
    const archive = await db.cycle_archives.get('old')
    expect(archive?.cycleId).toBe('old')
  })

  it('upserts and filters tasks by run and state', async () => {
    const tasks: Task[] = [
      { id: 't1', runId: 'r1', state: 'DUMPED', text: 'a', createdAt: new Date().toISOString() },
      { id: 't2', runId: 'r1', state: 'SKIPPED', text: 'b', createdAt: new Date().toISOString() },
      { id: 't3', runId: 'r2', state: 'CANDIDATE', text: 'c', createdAt: new Date().toISOString() },
    ]
    await repository.upsertTasks(tasks)
    const filtered = await repository.listTasksByRun('r1', ['SKIPPED'])
    expect(filtered.map((t) => t.id)).toEqual(['t2'])
  })

  it('debug stats and ping work', async () => {
    const pingResult = await debugPing()
    expect(pingResult).not.toHaveProperty('error')
    const stats = await debugStats()
    if ('error' in stats) throw new Error(String(stats.error))
    expect(stats.schemaVersion).toBe(1)
    expect(stats.counts.tasks).toBeGreaterThanOrEqual(1)
  })
})
