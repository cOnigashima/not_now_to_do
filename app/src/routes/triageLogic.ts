import type { Task, TaskState } from '../storage/types'

export type UndoEntry = {
  task: Task
  prevState: TaskState
  nextState: TaskState
}

export type TriageState = {
  queue: Task[]
  candidates: Task[]
  skipped: Task[]
  undoStack: UndoEntry[]
}

export const initTriageState = (
  queue: Task[],
  candidates: Task[],
  skipped: Task[],
): TriageState => ({
  queue,
  candidates,
  skipped,
  undoStack: [],
})

export const shouldComplete = (queueLength: number, candidateCount: number, limit = 5) =>
  queueLength === 0 || candidateCount >= limit

const cloneTaskWithState = (task: Task, state: TaskState): Task => ({
  ...task,
  state,
})

export const triageOut = (state: TriageState): TriageState => {
  if (!state.queue.length) return state
  const [current, ...rest] = state.queue
  const nextTask = cloneTaskWithState(current, 'SKIPPED')
  return {
    queue: rest,
    candidates: state.candidates,
    skipped: [...state.skipped, nextTask],
    undoStack: [
      ...state.undoStack,
      { task: current, prevState: current.state, nextState: 'SKIPPED' },
    ],
  }
}

export const triageIn = (state: TriageState): TriageState => {
  if (!state.queue.length) return state
  const [current, ...rest] = state.queue
  const nextTask = cloneTaskWithState(current, 'CANDIDATE')
  return {
    queue: rest,
    candidates: [...state.candidates, nextTask],
    skipped: state.skipped,
    undoStack: [
      ...state.undoStack,
      { task: current, prevState: current.state, nextState: 'CANDIDATE' },
    ],
  }
}

export const triageUndo = (state: TriageState): TriageState => {
  if (!state.undoStack.length) return state
  const undoStack = [...state.undoStack]
  const last = undoStack.pop() as UndoEntry

  let queue = state.queue
  let candidates = state.candidates
  let skipped = state.skipped

  // remove task from current collections based on nextState
  if (last.nextState === 'CANDIDATE') {
    candidates = candidates.filter((t) => t.id !== last.task.id)
  } else if (last.nextState === 'SKIPPED') {
    skipped = skipped.filter((t) => t.id !== last.task.id)
  }

  if (last.prevState === 'DUMPED') {
    queue = [cloneTaskWithState(last.task, 'DUMPED'), ...queue]
  } else if (last.prevState === 'CANDIDATE') {
    candidates = [...candidates, cloneTaskWithState(last.task, 'CANDIDATE')]
  } else if (last.prevState === 'SKIPPED') {
    skipped = [...skipped, cloneTaskWithState(last.task, 'SKIPPED')]
  }

  return {
    queue,
    candidates,
    skipped,
    undoStack,
  }
}
