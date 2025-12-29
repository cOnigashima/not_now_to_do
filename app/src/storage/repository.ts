import { db } from './db'
import type {
  Cycle,
  CycleArchive,
  DecisionRun,
  DecisionRunStatus,
  EventLog,
  ID,
  SideQuestLog,
  Signal,
  Task,
  TaskState,
} from './types'

const addDays = (date: Date, days: number) => {
  const d = new Date(date)
  d.setUTCDate(d.getUTCDate() + days)
  return d
}

const DEFAULT_DURATION_DAYS = 7
const DEFAULT_TZ = 'Asia/Tokyo'

export interface Repository {
  getSchemaVersion(): Promise<number>
  getActiveCycle(): Promise<Cycle | null>
  rolloverAtomic(params: {
    trigger: 'auto' | 'manual'
    now?: Date
    durationDays?: number
    tz?: string
  }): Promise<Cycle>
  getLatestDecisionRun(cycleId: ID, status?: DecisionRunStatus): Promise<DecisionRun | null>
  getLatestDecisionRunByStatuses(cycleId: ID, statuses: DecisionRunStatus[]): Promise<DecisionRun | null>
  createDecisionRun(cycleId: ID, status: DecisionRunStatus): Promise<DecisionRun>
  updateDecisionRunStatus(runId: ID, status: DecisionRunStatus): Promise<void>
  finalizeDecisionRun(runId: ID, focusTaskId: ID): Promise<void>
  getLatestArchive(): Promise<CycleArchive | null>
  getTask(taskId: ID): Promise<Task | null>
  upsertTasks(tasks: Task[]): Promise<void>
  deleteTask(taskId: ID): Promise<void>
  getTask(taskId: ID): Promise<Task | null>
  listTasksByRun(runId: ID, states?: TaskState[]): Promise<Task[]>
  listSignals(runId: ID): Promise<Signal[]>
  listSideQuestLogs(cycleId: ID): Promise<SideQuestLog[]>
  logEvent(type: string, payload?: unknown): Promise<void>
}

const buildCycle = (start: Date, durationDays: number): Cycle => {
  const end = addDays(start, durationDays)
  return {
    id: crypto.randomUUID(),
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    status: 'active',
    createdAt: start.toISOString(),
  }
}

export const repository: Repository = {
  async getSchemaVersion() {
    await db.ensureSchemaVersion()
    return db.getSchemaVersion()
  },

  async getActiveCycle() {
    const active = await db.cycles.where('status').equals('active').first()
    return active ?? null
  },

  async rolloverAtomic({
    trigger,
    now,
    durationDays,
    tz,
  }: {
    trigger: 'auto' | 'manual'
    now?: Date
    durationDays?: number
    tz?: string
  }) {
    const start = now ?? new Date()
    const duration = durationDays ?? DEFAULT_DURATION_DAYS
    const timezone = tz ?? DEFAULT_TZ
    let next: Cycle | null = null
    await db.transaction(
      'rw',
      db.cycles,
      db.cycle_archives,
      db.decision_runs,
      db.tasks,
      async () => {
      const active = await db.cycles.where('status').equals('active').first()
      if (active) {
        const closedAt = start.toISOString()
        const runs = await db.decision_runs.where('cycleId').equals(active.id).toArray()
        const latestRun =
          runs.length === 0
            ? null
            : runs.reduce((latest, run) =>
                run.createdAt > latest.createdAt ? run : latest,
              )
        let focusTask: CycleArchive['focusTask']
        if (latestRun?.focusTaskId) {
          const task = await db.tasks.get(latestRun.focusTaskId)
          if (task) {
            focusTask = {
              id: task.id,
              text: task.text,
              unfinished: task.state !== 'DONE',
            }
          }
        }
        const skipped = latestRun
          ? await db.tasks
              .where('[runId+state]')
              .anyOf([[latestRun.id, 'SKIPPED']])
              .toArray()
          : []
        const archive: CycleArchive = {
          cycleId: active.id,
          focusTask,
          skipped: skipped.map((task) => ({ id: task.id, text: task.text })),
          closedAt,
        }
        await db.cycle_archives.put(archive)
        await db.cycles.update(active.id, { status: 'closed', closedAt })
      }
      const newCycle = buildCycle(start, duration)
      await db.cycles.add(newCycle)
      next = newCycle
    },
    )

    try {
      const event: EventLog = {
        id: crypto.randomUUID(),
        type: 'rollover',
        payload: { trigger, durationDays: duration, tz: timezone },
        createdAt: new Date().toISOString(),
      }
      await db.events.add(event)
    } catch (e) {
      // best effort; ignore
    }
    if (!next) throw new Error('Rollover failed to create new cycle')
    return next
  },

  async getLatestDecisionRun(cycleId: ID, status?: DecisionRunStatus): Promise<DecisionRun | null> {
    const runs = await db.decision_runs.where('cycleId').equals(cycleId).toArray()
    const filtered = status ? runs.filter((run) => run.status === status) : runs
    if (!filtered.length) return null
    return filtered.reduce((latest, run) =>
      run.createdAt > latest.createdAt ? run : latest,
    )
  },

  async getLatestDecisionRunByStatuses(
    cycleId: ID,
    statuses: DecisionRunStatus[],
  ): Promise<DecisionRun | null> {
    const runs = await db.decision_runs.where('cycleId').equals(cycleId).toArray()
    const filtered = runs.filter((run) => statuses.includes(run.status))
    if (!filtered.length) return null
    return filtered.reduce((latest, run) =>
      run.createdAt > latest.createdAt ? run : latest,
    )
  },

  async createDecisionRun(cycleId: ID, status: DecisionRunStatus): Promise<DecisionRun> {
    const createdAt = new Date().toISOString()
    const run: DecisionRun = {
      id: crypto.randomUUID(),
      cycleId,
      status,
      createdAt,
    }
    await db.decision_runs.add(run)
    return run
  },

  async updateDecisionRunStatus(runId: ID, status: DecisionRunStatus): Promise<void> {
    await db.decision_runs.update(runId, { status })
  },

  async finalizeDecisionRun(runId: ID, focusTaskId: ID): Promise<void> {
    await db.decision_runs.update(runId, { focusTaskId, status: 'decided' })
  },

  async getLatestArchive() {
    const latest = await db.cycle_archives.orderBy('closedAt').reverse().first()
    return latest ?? null
  },

  async upsertTasks(tasks: Task[]): Promise<void> {
    if (!tasks.length) return
    await db.tasks.bulkPut(tasks)
  },

  async deleteTask(taskId: ID): Promise<void> {
    await db.tasks.delete(taskId)
  },

  async getTask(taskId: ID): Promise<Task | null> {
    const task = await db.tasks.get(taskId)
    return task ?? null
  },

  async listTasksByRun(runId: ID, states?: TaskState[]): Promise<Task[]> {
    const anyStates = states && states.length
    if (anyStates) {
      return db.tasks.where('[runId+state]').anyOf(states.map((s) => [runId, s])).toArray()
    }
    return db.tasks.where('runId').equals(runId).toArray()
  },

  async listSignals(runId: ID): Promise<Signal[]> {
    return db.signals.where('runId').equals(runId).toArray()
  },

  async listSideQuestLogs(cycleId: ID): Promise<SideQuestLog[]> {
    return db.side_quest_logs.where('cycleId').equals(cycleId).toArray()
  },

  async logEvent(type: string, payload?: unknown): Promise<void> {
    const event: EventLog = {
      id: crypto.randomUUID(),
      type,
      payload,
      createdAt: new Date().toISOString(),
    }
    await db.events.add(event)
  },
}
