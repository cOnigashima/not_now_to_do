import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CTAButton from '../ui/CTAButton'
import { setProgressFlags } from '../app/guards'
import { useProgress } from '../app/progress'
import { ensureActiveCycle } from '../storage/ensureActiveCycle'
import { repository } from '../storage/repository'
import type { DecisionRun, Task } from '../storage/types'

const QUESTIONS = [
  {
    id: 'q1',
    text: '今日中にやらないと誰かが困る？',
    hint: '困らないなら今じゃない。',
  },
  {
    id: 'q2',
    text: '放置しても本当にまずい？',
    hint: 'まずくないなら今じゃない。',
  },
  {
    id: 'q3',
    text: 'これは「やりたい」？ ただの義務感？',
    hint: '義務感だけなら今じゃない。',
  },
]

const DecideScreen: React.FC = () => {
  const navigate = useNavigate()
  const { progress, setProgress } = useProgress()
  const [run, setRun] = useState<DecisionRun | null>(null)
  const [remaining, setRemaining] = useState<Task[]>([])
  const [qIndex, setQIndex] = useState(0)
  const [tIndex, setTIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const currentTask = useMemo(
    () => (remaining.length ? remaining[Math.min(tIndex, remaining.length - 1)] : null),
    [remaining, tIndex],
  )
  const question = QUESTIONS[qIndex]
  const progressText = `${qIndex + 1} / ${QUESTIONS.length}`

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const cycle = await ensureActiveCycle()
      const latest = await repository.getLatestDecisionRunByStatuses(cycle.id, ['decide', 'triage'])
      if (!latest) {
        navigate('/dump', { replace: true })
        return
      }
      if (latest.status === 'triage') {
        await repository.updateDecisionRunStatus(latest.id, 'decide')
      }
      const list = await repository.listTasksByRun(latest.id, ['CANDIDATE'])
      if (!list.length) {
        navigate('/dump', { replace: true })
        return
      }
      list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      setRun(latest)
      setRemaining(list)
      setTIndex(0)
      setQIndex(0)
    } catch (e) {
      setError('候補の読み込みに失敗した。')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const finalize = async (focusId: string) => {
    if (!run) return
    try {
      setSaving(true)
      await repository.finalizeDecisionRun(run.id, focusId)
      setProgress(setProgressFlags(progress, { decideDone: true }))
      navigate('/result')
    } catch (e) {
      setError('確定に失敗した。もう一度。')
    } finally {
      setSaving(false)
    }
  }

  const advanceTask = () => {
    const next = tIndex + 1
    if (next >= remaining.length) {
      // 質問を切り替える
      const nextQ = qIndex + 1
      if (nextQ >= QUESTIONS.length || remaining.length === 1) {
        finalize(remaining[0].id)
        return
      }
      setQIndex(nextQ)
      setTIndex(0)
    } else {
      setTIndex(next)
    }
  }

  const answerNo = () => {
    if (!currentTask) return
    const filtered = remaining.filter((t) => t.id !== currentTask.id)
    if (!filtered.length) {
      navigate('/dump', { replace: true })
      return
    }
    if (filtered.length === 1) {
      finalize(filtered[0].id)
      return
    }
    setRemaining(filtered)
    setTIndex((prev) => Math.min(prev, filtered.length - 1))
  }

  const answerYes = () => {
    advanceTask()
  }

  const redoTriage = async () => {
    if (!run) {
      navigate('/dump')
      return
    }
    try {
      setSaving(true)
      const allTasks = await repository.listTasksByRun(run.id)
      const resetTasks = allTasks.map((t) =>
        t.state === 'CANDIDATE' || t.state === 'SKIPPED'
          ? { ...t, state: 'DUMPED' }
          : t,
      )
      if (resetTasks.length) {
        await repository.upsertTasks(resetTasks)
      }
      await repository.updateDecisionRunStatus(run.id, 'dump')
      setProgress({
        dumpDone: false,
        triageDone: false,
        decideDone: false,
      })
      navigate('/dump', { replace: true })
    } catch (e) {
      setError('やり直しに失敗した。もう一度。')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="panel stack">
        <h1 className="title">決める</h1>
        <p className="note">読み込み中…</p>
      </div>
    )
  }

  if (!run || !remaining.length || !currentTask) {
    return (
      <div className="panel stack">
        <h1 className="title">決める</h1>
        <p className="note">候補がない。吐き出しに戻ろう。</p>
        <CTAButton label="吐き出すへ" onClick={() => navigate('/dump')} />
      </div>
    )
  }

  return (
    <div className="panel stack">
      <div className="stack">
        <h1 className="title">決める</h1>
        <p className="subtitle">3つの質問で、今やる1件だけ残す。</p>
      </div>
      <div className="row spread">
        <p className="note">質問 {progressText}</p>
        <p className="note">残り {remaining.length} 件</p>
      </div>
      {error ? <p className="note error-text">{error}</p> : null}

      <div className="decide-question">
        <p className="decide-question-main">{question.text}</p>
        <p className="decide-question-sub">{question.hint}</p>
      </div>

      <div className="decide-card">
        <p className="decide-task">{currentTask.text}</p>
      </div>

      <div className="decide-actions">
        <button className="soft-button danger" onClick={answerNo} disabled={saving}>
          困らない（外す）
        </button>
        <button className="soft-button accent" onClick={answerYes} disabled={saving}>
          困る（残す）
        </button>
      </div>

      <CTAButton label="候補を見直す（/triageへ）" onClick={redoTriage} disabled={saving} />
    </div>
  )
}

export default DecideScreen
