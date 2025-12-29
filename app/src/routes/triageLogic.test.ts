import { describe, expect, it } from 'vitest'
import type { Task } from '../storage/types'
import {
  initTriageState,
  shouldComplete,
  triageIn,
  triageOut,
  triageUndo,
} from './triageLogic'

const task = (id: string, state: Task['state'] = 'DUMPED'): Task => ({
  id,
  runId: 'r1',
  state,
  text: `t-${id}`,
  createdAt: `2024-01-01T00:00:0${id}Z`,
})

describe('triageLogic', () => {
  it('moves DUMPED to SKIPPED on out and records undo', () => {
    const s0 = initTriageState([task('1'), task('2')], [], [])
    const s1 = triageOut(s0)
    expect(s1.queue.map((t) => t.id)).toEqual(['2'])
    expect(s1.skipped.map((t) => t.id)).toEqual(['1'])
    expect(s1.undoStack).toHaveLength(1)
    expect(s1.undoStack[0].nextState).toBe('SKIPPED')
  })

  it('moves DUMPED to CANDIDATE on in and records undo', () => {
    const s0 = initTriageState([task('1')], [], [])
    const s1 = triageIn(s0)
    expect(s1.queue).toHaveLength(0)
    expect(s1.candidates.map((t) => t.id)).toEqual(['1'])
    expect(s1.undoStack[0].nextState).toBe('CANDIDATE')
  })

  it('undo restores previous state and queue ordering', () => {
    const s0 = initTriageState([task('1'), task('2')], [], [])
    const s1 = triageIn(s0) // move 1 to candidate
    const s2 = triageOut(s1) // move 2 to skipped
    const s3 = triageUndo(s2) // undo skip of 2 -> back to queue head
    expect(s3.queue.map((t) => t.id)).toEqual(['2'])
    expect(s3.candidates.map((t) => t.id)).toEqual(['1'])
    expect(s3.skipped).toHaveLength(0)
    const s4 = triageUndo(s3) // undo candidate of 1 -> back to queue head
    expect(s4.queue.map((t) => t.id)).toEqual(['1', '2'])
    expect(s4.candidates).toHaveLength(0)
  })

  it('shouldComplete triggers on queue empty or candidate limit', () => {
    expect(shouldComplete(0, 0)).toBe(true)
    expect(shouldComplete(1, 5)).toBe(true)
    expect(shouldComplete(1, 4)).toBe(false)
  })
})
