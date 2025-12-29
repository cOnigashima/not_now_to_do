import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useMotionValue, useTransform, type PanInfo, animate } from 'framer-motion'
import CTAButton from '../ui/CTAButton'
import { setProgressFlags } from '../app/guards'
import { useProgress } from '../app/progress'
import { ensureActiveCycle } from '../storage/ensureActiveCycle'
import { repository } from '../storage/repository'
import type { DecisionRun, Task } from '../storage/types'
import {
  initTriageState,
  shouldComplete,
  triageIn,
  triageOut,
  triageUndo,
  type TriageState,
} from './triageLogic'

const CANDIDATE_LIMIT = 5

const sortByCreatedAt = (items: Task[]) => [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt))

const logEvent = (type: string, payload?: unknown) =>
  repository.logEvent(type, payload).catch(() => undefined)

const moodFrames = [
  { src: '/sloth/sloth-faces-0.webp', alt: 'ぼんやり' },
  { src: '/sloth/sloth-faces-1.webp', alt: 'ねむい' },
  { src: '/sloth/sloth-faces-2.webp', alt: 'うんざり' },
  { src: '/sloth/sloth-faces-3.webp', alt: 'しずか' },
  { src: '/sloth/sloth-faces-4.webp', alt: 'にこにこ' },
  { src: '/sloth/sloth-faces-5.webp', alt: 'ちょい不安' },
  { src: '/sloth/sloth-master-0.webp', alt: '達人' },
]

const commentByProgress = (done: number, total: number) => {
  if (!total) return '何もないよ。/dump で吐き出そう。'
  const ratio = done / total
  if (ratio === 0) return 'さて、どれが「今じゃない」かな'
  if (ratio < 0.35) return '深く考えなくていいよ'
  if (ratio < 0.7) return 'その調子。その反射で行こう'
  if (ratio < 0.95) return 'あとちょっと、サクッとね'
  return 'ラスト1枚。決めちゃおう'
}

const TriageScreen: React.FC = () => {
  const navigate = useNavigate()
  const { progress, setProgress } = useProgress()
  const [run, setRun] = useState<DecisionRun | null>(null)
  const [state, setState] = useState<TriageState>(initTriageState([], [], []))
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const completionRequested = useRef(false)
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-180, 0, 180], [-10, 0, 10])
  const opacity = useTransform(x, [-220, -80, 0, 80, 220], [0.2, 0.6, 1, 0.6, 0.2])
  const bgLeftOpacity = useTransform(x, [0, -160], [0, 0.25])
  const bgRightOpacity = useTransform(x, [0, 160], [0, 0.25])
  // show hints earlier and keep a faint baseline
  const hintOut = useTransform(x, [-60, -10, 0], [1, 0.4, 0.15])
  const hintIn = useTransform(x, [0, 10, 60], [0.15, 0.4, 1])

  useEffect(() => {
    let alive = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const cycle = await ensureActiveCycle()
        const latest = await repository.getLatestDecisionRunByStatuses(cycle.id, ['dump', 'triage'])
        if (!latest) {
          const fallback = await repository.getLatestDecisionRunByStatuses(cycle.id, ['decide', 'decided'])
          if (fallback) {
            if (fallback.status === 'decide') {
              setProgress(
                setProgressFlags(progress, {
                  dumpDone: true,
                  triageDone: true,
                  decideDone: false,
                }),
              )
              navigate('/decide', { replace: true })
              return
            }
            if (fallback.status === 'decided') {
              setProgress(
                setProgressFlags(progress, {
                  dumpDone: true,
                  triageDone: true,
                  decideDone: true,
                }),
              )
              navigate('/result', { replace: true })
              return
            }
          }
          if (alive) {
            setRun(null)
            setState(initTriageState([], [], []))
          }
          return
        }
        let runToUse = latest
        if (latest.status === 'dump') {
          await repository.updateDecisionRunStatus(latest.id, 'triage')
          runToUse = { ...latest, status: 'triage' }
        }
        const dumped = sortByCreatedAt(await repository.listTasksByRun(runToUse.id, ['DUMPED']))
        const candidates = await repository.listTasksByRun(runToUse.id, ['CANDIDATE'])
        const skipped = await repository.listTasksByRun(runToUse.id, ['SKIPPED'])
        if (alive) {
          setRun(runToUse)
          setState(initTriageState(dumped, candidates, skipped))
        }
      } catch (e) {
        if (alive) setError('読み込みに失敗した。やり直して。')
      } finally {
        if (alive) setLoading(false)
      }
    }
    load()
    return () => {
      alive = false
    }
  }, [])

  const current = useMemo(() => state.queue[0], [state.queue])
  const processedCount = useMemo(
    () => state.candidates.length + state.skipped.length,
    [state.candidates.length, state.skipped.length],
  )
  const totalCount = processedCount + state.queue.length
  const comment = commentByProgress(processedCount, totalCount)
  const moodIndex = useMemo(() => {
    if (!totalCount) return 0
    const ratio = processedCount / totalCount
    if (ratio < 0.2) return 0
    if (ratio < 0.35) return 1
    if (ratio < 0.55) return 2
    if (ratio < 0.75) return 3
    if (ratio < 0.95) return 4
    return 6 // 達人
  }, [processedCount, totalCount])

  const applyCompletion = async (nextState: TriageState) => {
    if (!run) return
    if (completionRequested.current) return
    completionRequested.current = true
    setWorking(true)
    try {
      if (nextState.queue.length) {
        const toSkip = nextState.queue.map((t) => ({ ...t, state: 'SKIPPED' as const }))
        await repository.upsertTasks(toSkip)
        nextState = {
          ...nextState,
          skipped: [...nextState.skipped, ...toSkip],
          queue: [],
        }
      }
      await repository.updateDecisionRunStatus(run.id, 'decide')
      void logEvent('TRIAGE_COMPLETED', {
        runId: run.id,
        candidates: nextState.candidates.length,
        skipped: nextState.skipped.length,
      })
      setState(nextState)
      setProgress(
        setProgressFlags(progress, {
          dumpDone: true,
          triageDone: true,
          decideDone: false,
        }),
      )
      navigate('/decide')
    } catch (e) {
      completionRequested.current = false
      setError('仕分けの保存に失敗した。もう一度やってみて。')
    } finally {
      setWorking(false)
    }
  }

  const handleOut = async (fromSwipe = false, velocity = 0) => {
    if (!run || !current || working || loading) return
    setWorking(true)
    try {
      if (fromSwipe) {
        const distance = window.innerWidth * 0.65
        await animate(x, -distance, {
          type: 'tween',
          ease: 'easeOut',
          duration: 0.55,
        })
      }
      const updated = { ...current, state: 'SKIPPED' as const }
      await repository.upsertTasks([updated])
      void logEvent('TASK_TRIAGED_OUT', { taskId: current.id, runId: run.id })
      const nextState = triageOut(state)
      setState(nextState)
      if (shouldComplete(nextState.queue.length, nextState.candidates.length, CANDIDATE_LIMIT)) {
        await applyCompletion(nextState)
      }
    } catch (e) {
      setError('保存に失敗した。もう一度試して。')
    } finally {
      setWorking(false)
      if (!fromSwipe) x.set(0)
    }
  }

  const handleIn = async (fromSwipe = false, velocity = 0) => {
    if (!run || !current || working || loading) return
    setWorking(true)
    try {
      if (fromSwipe) {
        const distance = window.innerWidth * 0.65
        await animate(x, distance, {
          type: 'tween',
          ease: 'easeOut',
          duration: 0.55,
        })
      }
      const updated = { ...current, state: 'CANDIDATE' as const }
      await repository.upsertTasks([updated])
      void logEvent('TASK_TRIAGED_IN', { taskId: current.id, runId: run.id })
      const nextState = triageIn(state)
      setState(nextState)
      if (shouldComplete(nextState.queue.length, nextState.candidates.length, CANDIDATE_LIMIT)) {
        await applyCompletion(nextState)
      }
    } catch (e) {
      setError('保存に失敗した。もう一度試して。')
    } finally {
      setWorking(false)
      if (!fromSwipe) x.set(0)
    }
  }

  const handleUndo = async () => {
    if (working || loading) return
    if (!state.undoStack.length) return
    const last = state.undoStack[state.undoStack.length - 1]
    setWorking(true)
    try {
      const reverted = { ...last.task, state: last.prevState }
      await repository.upsertTasks([reverted])
      void logEvent('TRIAGE_UNDO', { taskId: last.task.id, runId: run?.id })
      setState(triageUndo(state))
    } catch (e) {
      setError('戻せなかった。もう一度試して。')
    } finally {
      setWorking(false)
    }
  }

  useEffect(() => {
    if (current) x.set(0)
  }, [current, x])

  const handleDragEnd = async (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (!current || working || loading) {
      x.set(0)
      return
    }
    const threshold = 80
    if (info.offset.x > threshold) {
      await handleIn(true, info.velocity.x)
      x.set(0)
    } else if (info.offset.x < -threshold) {
      await handleOut(true, info.velocity.x)
      x.set(0)
    } else {
      x.set(0)
    }
  }

  const goDump = () => navigate('/dump')

  useEffect(() => {
    if (loading || working) return
    if (!run) return
    if (shouldComplete(state.queue.length, state.candidates.length, CANDIDATE_LIMIT)) {
      void applyCompletion(state)
    }
  }, [loading, working, run, state, state.queue.length, state.candidates.length])

  if (loading) {
    return (
      <div className="panel stack">
        <h1 className="title">外す</h1>
        <p className="subtitle">読み込み中…</p>
      </div>
    )
  }

  if (!run) {
    return (
      <div className="panel stack">
        <h1 className="title">外す</h1>
        <p className="subtitle">何もないよ。/dump で吐き出そう。</p>
        <CTAButton label="吐き出すへ戻る" onClick={goDump} />
      </div>
    )
  }

  return (
    <div className="triage-shell">
      <header className="triage-header bare">
        <div className="sloth-stack" aria-hidden>
          <img src={moodFrames[moodIndex].src} alt={moodFrames[moodIndex].alt} className="sloth-face" />
        </div>
        <p className="comment-text">{comment}</p>
        <div className="pill pill-ghost">残り {state.queue.length}</div>
      </header>

      <main className="triage-main">
        <div className="card canvas plain">
          {current ? (
            <>
              <div className="swipe-hint-bar">
                <motion.span className="swipe-hint out" style={{ opacity: hintOut }}>
                  今じゃない
                </motion.span>
                <motion.span className="swipe-hint in" style={{ opacity: hintIn }}>
                  残す
                </motion.span>
              </div>
              <motion.div
                className="swipe-card giant"
                style={{ x, rotate, opacity }}
                drag="x"
                dragConstraints={{ left: -200, right: 200 }}
                dragElastic={0.25}
                onDragEnd={handleDragEnd}
              >
                <p className="task-giant">{current.text}</p>
              </motion.div>
            </>
          ) : (
            <p className="subtitle">カードはもう無いよ。</p>
          )}
        </div>
      </main>

      <footer className="triage-footer">
        <div className="action action-left">
          <button className="soft-button" onClick={handleOut} disabled={working}>
            <span className="chevron">←</span>
            今じゃない
          </button>
        </div>
        <button className="undo-dot" onClick={handleUndo} disabled={working || !state.undoStack.length}>
          <span className="undo-icon">⟲</span>
          <span className="undo-label">Undo</span>
        </button>
        <div className="action action-right">
          <button className="soft-button accent" onClick={handleIn} disabled={working}>
            残す
            <span className="chevron">→</span>
          </button>
        </div>
      </footer>

      <div className="stack bottom-hint">
        <p className="note">スワイプでもボタンでもOK。候補が {CANDIDATE_LIMIT} 件か全部なくなったら自動で進むよ。</p>
        {error ? <p className="note error-text">{error}</p> : null}
      </div>
    </div>
  )
}

export default TriageScreen
