import { useNavigate } from 'react-router-dom'
import CTAButton from '../ui/CTAButton'
import { HomeFocus } from './homeFocus'

const HomeScreen: React.FC = () => {
  const navigate = useNavigate()

  return (
    <div className="panel stack">
      <div className="stack">
        <h1 className="title">今じゃない！</h1>
        <p className="subtitle">静かな待機。やらないを決めにいこう。</p>
        <div className="hero-sloth">
          <img src="/sloth/sloth-master-0.webp" alt="達人スロース" />
        </div>
      </div>
      <HomeFocus />
      <CTAButton
        label="吐き出すへ"
        onClick={() => navigate('/dump')}
      />
      <CTAButton
        label="前回をみる"
        onClick={() =>
          navigate('/prev', { state: { fromExplicitLink: true } })
        }
      />
      <CTAButton
        label="ロールオーバー（デバッグ）"
        onClick={() => navigate('/prev', { state: { fromExplicitLink: true } })}
      />
      <p className="note">
        管理はしない。ただ「今やる1件」を決めるための入り口。
      </p>
    </div>
  )
}

export default HomeScreen
