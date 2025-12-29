export type ID = string

export type CycleStatus = 'active' | 'closed'

export type Cycle = {
  id: ID
  startAt: string // ISO
  endAt: string // ISO
  closedAt?: string // ISO
  status: CycleStatus
  createdAt: string
}

export type DecisionRunStatus = 'dump' | 'triage' | 'decide' | 'decided'

export type DecisionRun = {
  id: ID
  cycleId: ID
  status: DecisionRunStatus
  focusTaskId?: ID
  createdAt: string
}

export type TaskState = 'DUMPED' | 'SKIPPED' | 'CANDIDATE' | 'DONE'

export type Task = {
  id: ID
  runId: ID
  state: TaskState
  text: string
  createdAt: string
}

export type Signal = {
  id: ID
  runId: ID
  taskId: ID
  q1?: number
  q2?: number
  q3?: number
}

export type SideQuestLog = {
  id: ID
  cycleId: ID
  text: string
  createdAt: string
}

export type CycleArchive = {
  cycleId: ID
  focusTask?: { id: ID; text: string; unfinished?: boolean }
  skipped?: { id: ID; text: string }[]
  closedAt: string
}

export type EventLog = {
  id: ID
  type: string
  payload?: unknown
  createdAt: string
}
