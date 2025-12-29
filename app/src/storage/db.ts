import Dexie from 'dexie'
import type { Table } from 'dexie'
import type {
  Cycle,
  DecisionRun,
  Task,
  Signal,
  SideQuestLog,
  CycleArchive,
  EventLog,
} from './types'

export const SCHEMA_VERSION = 1
const META_SCHEMA_KEY = 'schema_version'

export class ImajanaiDB extends Dexie {
  meta!: Table<{ key: string; value: unknown }>
  cycles!: Table<Cycle>
  decision_runs!: Table<DecisionRun>
  tasks!: Table<Task>
  signals!: Table<Signal>
  side_quest_logs!: Table<SideQuestLog>
  cycle_archives!: Table<CycleArchive>
  events!: Table<EventLog>

  constructor() {
    super('imajanai-db')
    this.version(1).stores({
      meta: 'key',
      cycles: 'id, status',
      decision_runs: 'id, cycleId, createdAt, focusTaskId',
      tasks: 'id, runId, state, [runId+state], createdAt',
      signals: 'id, runId, taskId',
      side_quest_logs: 'id, cycleId, createdAt',
      cycle_archives: 'cycleId, closedAt',
      events: 'id, createdAt',
    })
  }

  async ensureSchemaVersion(): Promise<void> {
    await this.meta.put({ key: META_SCHEMA_KEY, value: SCHEMA_VERSION })
  }

  async getSchemaVersion(): Promise<number> {
    const row = await this.meta.get(META_SCHEMA_KEY)
    return (row?.value as number) ?? SCHEMA_VERSION
  }
}

export const db = new ImajanaiDB()
