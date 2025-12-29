import { describe, expect, it } from 'vitest'
import { evaluateRoute } from './guards'
import type { StageProgress } from './progress'

const baseProgress: StageProgress = {
  dumpDone: false,
  triageDone: false,
  decideDone: false,
}

describe('evaluateRoute', () => {
  it('allows dump when nothing done', () => {
    const res = evaluateRoute('/dump', baseProgress, null)
    expect(res.allow).toBe(true)
  })

  it('blocks triage without dumpDone', () => {
    const res = evaluateRoute('/triage', baseProgress, null)
    expect(res).toEqual({ allow: false, redirectTo: '/dump' })
  })

  it('allows triage when dumpDone', () => {
    const res = evaluateRoute('/triage', { ...baseProgress, dumpDone: true }, null)
    expect(res.allow).toBe(true)
  })

  it('requires explicit flag for /prev', () => {
    const res = evaluateRoute('/prev', baseProgress, { fromExplicitLink: false })
    expect(res).toEqual({ allow: false, redirectTo: '/dump' })
  })

  it('allows /prev with explicit flag', () => {
    const res = evaluateRoute('/prev', baseProgress, { fromExplicitLink: true })
    expect(res.allow).toBe(true)
  })

  it('blocks /decide when triage not done', () => {
    const res = evaluateRoute('/decide', { ...baseProgress, dumpDone: true }, null)
    expect(res).toEqual({ allow: false, redirectTo: '/dump' })
  })

  it('allows /decide when triageDone is true', () => {
    const res = evaluateRoute('/decide', { dumpDone: true, triageDone: true, decideDone: false }, null)
    expect(res.allow).toBe(true)
  })
})
