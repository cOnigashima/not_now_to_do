# Technology Stack

## Architecture
- モバイル最適PWA（SPA）。オフライン前提でIndexedDBを唯一の永続層とする。
- Cycle/DecisionRun/Task を中心にしたクライアントサイドドメインモデル。状態が正、イベントはログ（Event Sourcing は将来拡張）。
- Cycleは可変。期間変更は「次Cycle生成時」にのみ反映し、進行中のCycleは不変。
- 将来のラップ前提：Capacitor/Tauriでネイティブラップ可能な構成を想定。

## Core Technologies
- **Language**: TypeScript（strict）
- **Framework**: React + Vite（軽量・PWA対応、暫定。要望あれば置き換え可）
- **Routing**: React Router
- **Runtime**: Node.js 20+（開発ツール）、ブラウザ（モバイル Safari/Chrome を優先）

## Key Libraries
- ステート管理：最小構成（React hooks）＋必要に応じて軽量ストア（例: Zustand）。
- IndexedDB アクセス：Dexie（型安全・トランザクション容易）。
- PWA/Service Worker：Vite PWA Plugin + Workbox（静的アセットのみプリキャッシュ、runtime cacheなし＝PWAレベル2）。
- テスト：Vitest + React Testing Library（UI最小）

## Development Standards

### Type Safety
- TS strict。`any`禁止、`unknown`→絞り込み必須。

### Code Quality
- ESLint（typescript-eslint, react-hooks）＋ Prettier。
- import順：外部→エイリアス→相対。副作用importを最下段に。

### Testing
- ドメイン関数のユニットテストを優先（DecisionRun判定/rollover計算など）。
- 主要UXフロー（dump→triage→decide）の統合テストを少数でカバー。
- オフライン/IndexedDB周りはモックで速度最優先。

## Development Environment

### Required Tools
- Node.js 20+
- パッケージマネージャ：pnpm 推奨（npmでも可）

### Common Commands
```bash
pnpm dev     # 開発サーバ（PWAデバッグ）
pnpm build   # 本番ビルド
pnpm test    # 単体・統合テスト
```

## Key Technical Decisions
- オフラインファースト：認証・同期・バックアップは持たない（MVP）。
- スキーマ固定：IndexedDB テーブルをドメインモデルに対応させる（meta, cycles, decision_runs, tasks, signals, side_quest_logs, cycle_archives, events[任意]）。
- FOCUSはTask状態に埋めず、DecisionRun.focus_task_idで指名する。
- Undoは篩（triage）フェーズのみ無制限。
- Cycle期間変更は「次のCycle open時」にのみ適用し、進行中のCycleの境界は固定。
- PWA=2方針：静的アセットのみ precache。IndexedDBが唯一の永続層で、runtime cache は持たない（デバッグ容易性優先）。

## Technology Plan
- **今すぐ（MVP）**: Vite + React + React Router / Dexie(IndexedDB) / vite-plugin-pwa / core(純TS)+storage+ui の薄い分離。人格・文言は最後に入れる（UI段でまとめて実装）。
- **売れたら（モバイル）**: Capacitor で包んで IAP・必要ならPushを追加。
- **売れたら（同期）**: APIサーバ＋DBを選定し、まずバックアップ用途のSyncから着手。

---
updated_at: 2025-12-25
change_notes: Cycle可変の扱い、React Router採用、PWA=2（静的プリキャッシュのみ）と技術ロードマップ（人格投入のタイミングを含む）を追記
