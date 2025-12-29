# Project Structure

## Organization Philosophy
- ドメイン/体験ファースト。UXの三段階（dump/triage/decide）とCycle単位の概念を中心に構成。
- PWA単一リポで完結。将来ラップ（Capacitor/Tauri）を妨げない層分離を意識。

## Directory Patterns

### `src/core/`
**Purpose**: Cycle/DecisionRun/Task/Signals/SideQuest 等の純粋ドメインモデル、型、ロジック、サービス（rollover判定、FOCUS指名など）。UI非依存。
**Example**: `src/core/task.ts`, `src/core/cycle-logic.ts`

### `src/storage/`
**Purpose**: IndexedDB アクセス（Dexie スキーマ、リポジトリ）。状態は core 型を返す。
**Example**: `src/storage/schema.ts`, `src/storage/repo.ts`

### `src/routes/`
**Purpose**: 画面とフロー（dump, triage, decide, result, prev, root）。React Router の各ページを配置。
**Example**: `src/routes/triage.tsx`, `src/routes/decide.tsx`

### `src/ui/`
**Purpose**: 再利用可能なUIプリミティブ（Button/Input/Sheetなど）。ビジネスロジック禁止。
**Example**: `src/ui/card.tsx`

### `src/app/`
**Purpose**: ルーティング設定とルートガード。`RootLayout` で `ensureActiveCycle` を共通適用し、プロバイダ/グローバル設定を集約。段階的ガードでフロー順序を強制。
**Example**: `src/app/router.tsx`, `src/app/providers.tsx`, `src/app/guards.ts`

### `src/lib/events/`
**Purpose**: イベントロギング（状態は正、イベントはログ）。将来のEvent Sourcing拡張ポイント。
- 使用実態の可視化と steering の根拠取得が主目的。
- リプレイや完全Event Sourcingは当面行わない。
**Example**: `src/lib/events/logger.ts`

## Naming Conventions
- Files: kebab-case (`focus-indicator.tsx`), ドメインは `*.ts`、コンポーネントは `*.tsx`。
- Components: PascalCase（DumpForm, TriageList）。
- Functions/variables: camelCase。
- データモデル型: PascalCase + `Type` suffix optional（`Task`, `CycleArchive`）。

## Import Organization
```typescript
// 外部
import { useEffect } from 'react'
// エイリアス（@ = src）
import { ensureActiveCycle } from '@/app/guards'
import { Cycle } from '@/core/cycle'
// 相対（同一feature内）
import { TriageCard } from './components/triage-card'
```

**Path Aliases**:
- `@/` → `src/`

## Code Organization Principles
- FOCUSはTask stateに持たず、DecisionRunに指名を集約。
- Cycleは可変だが、期間変更は「次Cycle生成時」にのみ反映（既存Cycleは不変）。
- 画面遷移順序固定：`/`(待機) → `/dump` → `/triage` → `/decide` → `/result` → `/prev`。URL直打ち時もガードで順守。
- Roll-overは `cycle close → archive → open` のユースケースを domain 層で一貫管理。
- 「毎日使わせない」「褒めるが管理しない」トーンをUIコピーで徹底。
- Router戦略：RootLayout＋共通ガード（B）で ensureActiveCycle を必ず通し、段階的ガード（C）で dump→triage→decide→result→root の順序を強制。
- PWA戦略：ひかえめSW（静的アセットのみプリキャッシュ、runtime cacheなし）。IndexedDBが唯一の永続層。
- 可変CycleのUX方針：内部は可変対応だが、MVPではUXを1パターン（rolling 7d）に固定し、毎回選ばせない。
- 体験トーン：ゆるい・短い・刺さる。肯定しすぎず否定しすぎず、管理や説教をしない。
- UXマイクロコピー（固定ガードレール）:
  - /dump 冒頭に一言：「あとで管理しない。今じゃないを決めるために書く。」
  - /dump CTAは `出しきった`（保存/管理ワードを避ける）。
  - /triage 開始時に1回だけ「深く考えなくていいよ。」を出し、理由付けUIを増やさない。
  - /result のボタンは「これでいく」等、決断と手放し感を強調（編集オプションは置かない）。

## Spec Roadmap (MVP, 6 steps)
- S0: Repo & App Skeleton（React Routerで6ルートの殻）
- S1: Storage & Schema（Dexieで imajanai-db, schema v1）
- S2: Cycle Rollover & Archives（ensureActiveCycle, close→archive→open）
- S3: DecisionRun – Dump（/dump で DUMPED 作成）
- S4: DecisionRun – Triage（スワイプ＋Undoで SKIPPED/CANDIDATE）
- S5: Decide/Result/Operate/Prev（Signals→FOCUS指名→運用・再投入）

---
updated_at: 2025-12-25
change_notes: UXマイクロコピーのガードレール（dump/triage/resultの一言とCTA）を追加。その他方針は継続。
