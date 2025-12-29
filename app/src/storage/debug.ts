import { repository } from './repository'
import { db } from './db'
import type { Task } from './types'

export const debugPing = async () => {
  try {
    const task: Task = {
      id: crypto.randomUUID(),
      runId: 'debug-run',
      state: 'DUMPED',
      text: 'debug-task',
      createdAt: new Date().toISOString(),
    }
    await repository.upsertTasks([task])
    const back = await repository.listTasksByRun('debug-run')
    return back.length > 0
  } catch (e) {
    return { error: String(e) }
  }
}

export const debugStats = async () => {
  try {
    const [version, tasks, cycles, archives] = await Promise.all([
      repository.getSchemaVersion(),
      db.tasks.count(),
      db.cycles.count(),
      db.cycle_archives.count(),
    ])
    return { schemaVersion: version, counts: { tasks, cycles, archives } }
  } catch (e) {
    return { error: String(e) }
  }
}

export const rolloverNow = async () => {
  const active = await repository.getActiveCycle()
  return repository.rolloverAtomic({ trigger: 'manual' })
}
