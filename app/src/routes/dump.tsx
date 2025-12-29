import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CTAButton from '../ui/CTAButton'
import { setProgressFlags } from '../app/guards'
import { useProgress } from '../app/progress'
import { ensureActiveCycle } from '../storage/ensureActiveCycle'
import { repository } from '../storage/repository'
import type { Cycle, DecisionRun, Task } from '../storage/types'

const DumpScreen: React.FC = () => {
  const navigate = useNavigate()
  const { progress, setProgress } = useProgress()
  const [input, setInput] = useState('')
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cycleRef = useRef<Cycle | null>(null)
  const runRef = useRef<DecisionRun | null>(null)
  const inFlightRunRef = useRef<Promise<DecisionRun> | null>(null)

  const goNext = () => {
    setProgress(setProgressFlags(progress, { dumpDone: true }))
    navigate('/triage')
  }

  const loadExisting = async () => {
    const cycle = await ensureActiveCycle()
    cycleRef.current = cycle
    const existing = await repository.getLatestDecisionRunByStatuses(cycle.id, [
      'dump',
      'triage',
      'decide',
    ])
    if (!existing) {
      runRef.current = null
      setTasks([])
      return
    }
    runRef.current = existing
    const list = await repository.listTasksByRun(existing.id, ['DUMPED'])
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    setTasks(list)
  }

  useEffect(() => {
    let alive = true
    const init = async () => {
      try {
        setLoading(true)
        await loadExisting()
      } catch (e) {
        if (alive) {
          setError('保存の読み込みに失敗した。いったん休もう。')
        }
      } finally {
        if (alive) setLoading(false)
      }
    }
    init()
    return () => {
      alive = false
    }
  }, [])

  const getOrCreateRun = async (): Promise<DecisionRun> => {
    if (runRef.current) return runRef.current
    if (inFlightRunRef.current) return inFlightRunRef.current
    const promise = (async () => {
      const cycle = cycleRef.current ?? (await ensureActiveCycle())
      cycleRef.current = cycle
      const existing = await repository.getLatestDecisionRunByStatuses(cycle.id, [
        'dump',
        'triage',
        'decide',
      ])
      if (existing) {
        if (existing.status !== 'dump') {
          await repository.updateDecisionRunStatus(existing.id, 'dump')
        }
        return { ...existing, status: 'dump' as const }
      }
      return repository.createDecisionRun(cycle.id, 'dump')
    })()
    inFlightRunRef.current = promise
    const run = await promise
    inFlightRunRef.current = null
    runRef.current = run
    return run
  }

  const addTask = async () => {
    const trimmed = input.trim()
    if (!trimmed) return
    try {
      setSaving(true)
      const run = await getOrCreateRun()
      const task: Task = {
        id: crypto.randomUUID(),
        runId: run.id,
        state: 'DUMPED',
        text: trimmed,
        createdAt: new Date().toISOString(),
      }
      await repository.upsertTasks([task])
      setTasks((prev) => [...prev, task])
      setInput('')
    } catch (e) {
      setError('保存に失敗した。入力は止める。')
    } finally {
      setSaving(false)
    }
  }

  const handleCta = async () => {
    if (error) {
      goNext()
      return
    }
    if (input.trim()) {
      await addTask()
      return
    }
    goNext()
  }

  const handleDelete = async (taskId: string) => {
    try {
      setSaving(true)
      await repository.deleteTask(taskId)
      setTasks((prev) => prev.filter((task) => task.id !== taskId))
    } catch (e) {
      setError('削除に失敗した。いったん休もう。')
    } finally {
      setSaving(false)
    }
  }

  const handleKeyDown: React.KeyboardEventHandler<HTMLInputElement> = async (event) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    if (loading || saving || error) return
    await addTask()
  }

  const inputDisabled = loading || saving || !!error
  const ctaDisabled = loading || saving
  const bubbleText =
    tasks.length === 0
      ? '頭にあるもの、ぜんぶ吐き出そう。あとで管理しない。'
      : 'いいね、その調子でもっと吐き出して。'

  return (
    <div className="panel dump-shell">
      <div className="dump-top">
        <h1 className="title">吐き出す</h1>
        <p className="subtitle">あとで管理しない。今じゃないを決めるために書く。</p>
        {/* hero-sloth は不要に */}
      </div>
      {error ? <p className="note error-text">{error}</p> : null}
      {!tasks.length && !loading ? (
        <p className="note empty-note">まだ何も吐き出していないよ。</p>
      ) : null}
      <div className="dump-scroll">
        {tasks.length ? (
          <ul className="dump-list">
            {tasks.map((task) => (
              <li key={task.id} className="dump-item">
                <span className="dump-text">{task.text}</span>
                <button
                  type="button"
                  className="dump-delete"
                  onClick={() => handleDelete(task.id)}
                  disabled={saving}
                  aria-label="削除"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="dump-bottom">
        <div className="dump-character-row">
          <div className="dump-character-img" aria-hidden="true">
            <img src="/sloth/sloth-master-2.webp" alt="" />
          </div>
          <div className="dump-bubble">
            <p className="dump-bubble-text">{bubbleText}</p>
          </div>
        </div>
        <div className="dump-input-wrap">
          <input
            className="dump-input"
            type="text"
            placeholder="頭にあることを吐き出す"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={inputDisabled}
          />
          <CTAButton label="出しきった" onClick={handleCta} disabled={ctaDisabled} />
        </div>
      </div>
    </div>
  )
}

export default DumpScreen
