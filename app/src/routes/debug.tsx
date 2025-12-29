import { useEffect, useState } from 'react'
import CTAButton from '../ui/CTAButton'
import { debugPing, debugStats } from '../storage/debug'

type Stats =
  | { schemaVersion: number; counts: { tasks: number; cycles: number; archives: number } }
  | { error: string }

const DebugScreen: React.FC = () => {
  const [stats, setStats] = useState<Stats | null>(null)
  const [pingResult, setPingResult] = useState<string>('未実行')
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    const stat = await debugStats()
    setStats(stat)
    const ping = await debugPing()
    setPingResult(typeof ping === 'object' && 'error' in ping ? `error: ${ping.error}` : 'ok')
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="panel stack">
      <div className="stack">
        <h1 className="title">Debug</h1>
        <p className="subtitle">IndexedDBの疎通確認</p>
      </div>
      <CTAButton label={loading ? '読み込み中…' : 'リロード'} onClick={load} disabled={loading} />
      <div className="stack">
        <div>
          <strong>Ping:</strong> {pingResult}
        </div>
        <div>
          <strong>Stats:</strong>{' '}
          {stats
            ? 'error' in stats
              ? stats.error
              : `schema=${stats.schemaVersion}, tasks=${stats.counts.tasks}, cycles=${stats.counts.cycles}, archives=${stats.counts.archives}`
            : '---'}
        </div>
      </div>
      <p className="note">この画面はデバッグ用。ユーザーには見せない前提。</p>
    </div>
  )
}

export default DebugScreen
