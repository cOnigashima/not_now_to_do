# Design Document

---
**Purpose**: S0でモバイルPWAの“殻”を用意し、ルーティングとガード構造を固定する。
**Users**: 初回利用のモバイルユーザーが、リロード・直打ちでも破綻せず6画面を行き来できる。
**Impact**: 後続S1+が安全に積み上げられるルーティング基盤とSW設定を提供する。
---

## Overview
- 6ルートのReact Router構成を用意し、RootLayout + 段階ガードで順序を担保する。
- PWAレベル2（静的アセットのみプリキャッシュ、runtime cacheなし）でオフライン耐性の最低限を確保。
- モバイル幅360–430pxでCTAが崩れずタップできる最小UIを用意し、管理ツールではないと示すコピーを配置。

### Goals
- 6ルートが直打ち/リロードで安定表示（Req 1）。
- フロー順序を構造で強制し、/prev は明示選択のみ許可（Req 2）。
- 静的プリキャッシュのみのSWを組み込み、オフラインでシェルを返す（Req 3）。
- モバイルでの可視性とタップ応答を保証、見た目完成度はスコープ外（Req 4）。
- /dump 文言とCTAで「管理ツールではない」を30秒で伝える（Req 5）。

### Non-Goals
- IndexedDB接続や ensureActiveCycle の本実装（S1/S2で対応）。
- スタイリング完成度やデザインシステム構築。
- runtime cache や同期・通知機能。

## Architecture
- パターン: シンプルSPA + RootLayout + RouteGuards + SW（precachingのみ）。
- ディレクトリ: `src/app/` (router, providers, guards), `src/routes/` (各画面), `src/ui/` (最低限のCTAコンポーネント)。

```mermaid
graph TD
    Browser --> AppShell
    AppShell --> Router
    Router --> RootLayout
    RootLayout --> StageGuard
    StageGuard --> Screens
    AppShell --> ServiceWorker
```

### Architecture Decisions
- RootLayoutで共通ガードを実行し、StageGuardで前段完了を判定。`/prev`は明示選択時のみ通す（Req 2）。
- StageProgress は sessionStorage に即席永続化し、リロード後も同一ステージに留まれるよう復元（S0の最小コスト対応）。
- SWは `vite-plugin-pwa` で静的ファイルのみ precache。`navigateFallback: '/index.html'` を設定し、オフライン時の深いURL直打ちもシェルにフォールバック（Req 3）。
- ensureActiveCycle はスタブで成功を返し、後続S2で差し替え（Req 2.3）。

### Technology Stack
| Layer | Choice / Version | Role in Feature | Notes |
|-------|------------------|-----------------|-------|
| Frontend | React 18 + React Router 6, Vite | ルーティングとシェル | SPA構成 |
| PWA | vite-plugin-pwa + Workbox | 静的precaching | runtime cacheなし, autoUpdate |
| UI | Minimal components in `src/ui` | CTAと文言表示 | スタイリング簡素 |
| Infra/Runtime | Node.js 20+, Mobile Safari/Chrome | 開発/実行 | | 

## System Flows
```mermaid
graph LR
    Start((/)) --> Dump[/dump/]
    Dump --> Triage[/triage/]
    Triage --> Decide[/decide/]
    Decide --> Result[/result/]
    Result --> Home[/]/
    Home --> Prev[/prev/]:::optional
    classDef optional stroke-dasharray: 3 3;
```
- 基本順序は `/ → /dump → /triage → /decide → /result → /`。`/prev` はユーザーが明示遷移したときのみ到達。
- 直打ち時は StageGuard が前段未完を検知し `/dump` にリダイレクト。

## Requirements Traceability
| Requirement | Summary | Components | Interfaces | Flows |
|-------------|---------|------------|------------|-------|
| 1 | 6ルート安定表示と404ハンドル | RouterConfig, AppShell | Route definitions, NotFound handler | Routing flow |
| 2 | 順序固定とガード | StageGuard, RootLayout, EnsureActiveCycleStub | StageGuardResult, EnsureActiveCycleService | Routing flow |
| 3 | PWAレベル2 | PwaServiceWorkerConfig | SW registration config | N/A |
| 4 | モバイル可視性・応答 | UIScaffold, CTAButton | BaseUIPanelProps | N/A |
| 5 | 誤解防止コピー | DumpScreen | Copy constants | N/A |

## Components and Interfaces

### Component Summary
| Component | Domain/Layer | Intent | Req | Dependencies (P0/P1) | Contracts |
|-----------|--------------|--------|-----|----------------------|-----------|
| AppShell | App | エントリ。RouterとSW登録を束ねる | 1,3 | RouterConfig (P0), PwaServiceWorkerConfig (P1) | State |
| RouterConfig | App | 6ルート定義とエラーハンドル | 1 | RootLayout (P0), Screens (P1) | Service |
| RootLayout | App | 共通レイアウト＋共通ガード呼び出し | 2 | StageGuard (P0), EnsureActiveCycleStub (P1) | Service |
| StageGuard | App | 前段完了を判定し必要ならリダイレクト | 2 | StageProgressState (P0) | Service |
| EnsureActiveCycleStub | App | S2までの仮実装。常にallowを返す | 2 | None | Service |
| DumpScreen/TriageScreen/DecideScreen/ResultScreen/PrevScreen/Home | Routes | 画面プレースホルダとナビCTA | 1,2,5 | UIScaffold (P1) | State |
| PwaServiceWorkerConfig | Build | SW設定（precachingのみ） | 3 | vite-plugin-pwa (P0) | State |
| UIScaffold/CTAButton | UI | タップ可能なボタンとコピー表示 | 4,5 | None | State |

### Interfaces
```typescript
type RouteId = '/' | '/dump' | '/triage' | '/decide' | '/result' | '/prev'

type StageProgress = {
  dumpDone: boolean
  triageDone: boolean
  decideDone: boolean
}

interface StageGuardResult {
  allow: boolean
  redirectTo?: RouteId
}

interface StageGuard {
  check(next: RouteId, progress: StageProgress): StageGuardResult
}

type CycleSummary = { id: string; startAt: string; endAt: string }

interface EnsureActiveCycleService {
  getActiveCycle(): Promise<CycleSummary | null>
}
```
- S0では `StageProgress` を sessionStorage に保存・復元（キー例: `imajanai-stage-progress`）。後続でIndexedDBへ差し替え可。
- EnsureActiveCycleService はS0で常に非nullを返すスタブだが、S2で未初期化時にnullを返す可能性があるため型はnull許容。

### Component Details
**RouterConfig**
- Routes: `/`, `/dump`, `/triage`, `/decide`, `/result`, `/prev`, fallback `/`。
- Error/NotFoundハンドル：未定義ルートを`/`へリダイレクトまたは簡易NotFound。
- Loader/elementで StageGuard を適用（または layout 内で useEffect 判定）。

**RootLayout**
- 責務: 共通ヘッダ/フッタ省略可、ガード実行と children のアウトレット。
- 前提: EnsureActiveCycleServiceがresolveするまでロード状態を許容。
- ガード失敗時は redirect。

**StageGuard**
- 判定: `next` が `/triage` なら dumpDone 必須、`/decide` なら triageDone 必須、`/result` なら decideDone 必須。
- `/prev` は「明示選択」のみ許可：`navigate('/prev', { state: { fromExplicitLink: true } })` など state フラグをチェック。フラグが無い直打ちは `/dump` へ。
- StageProgressは sessionStorage から初期化し、判定後も保存する。

**EnsureActiveCycleStub**
- `getActiveCycle` は `Promise.resolve({id:'stub', startAt: '', endAt: ''})` を返す想定（S0では非null固定）。将来S2で未初期化や破損時にnullを返し得るため型はnull許容。
- 失敗時は allow して進行を阻害しない。

**PwaServiceWorkerConfig**
- `registerType: 'autoUpdate'`, `workbox: { runtimeCaching: [], navigateFallback: '/index.html', navigateFallbackAllowlist: [/^\\/.*$/] }`, `includeAssets: ['favicon.svg', 'robots.txt']` 程度。
- `devOptions.enabled=false` で開発時SW無効。

**Screens (Dump/Triage/Decide/Result/Prev/Home)**
- 最小UI: 見出し、CTAボタン、必要なコピーのみ。
- `/dump` のコピー: 「あとで管理しない。今じゃないを決めるために書く。」、CTA「出しきった」。
- `/triage` 開始時に1回だけ「深く考えなくていいよ。」を表示。
- `/result` CTAは「これでいく」など手放し感の文言。

**UI Components**
- `CTAButton`（props: `label: string`, `onPress: () => void`, `disabled?: boolean`）
- `Panel` / `Stack` など簡素なレイアウトヘルパー（任意）。

## Data Models
- `StageProgress` を sessionStorage に保存・復元（キー例: `imajanai-stage-progress`）。後続でIndexedDBに移行可能。
- `CycleSummary` はスタブ用。永続化はS2でIndexedDBに移行。

## Error Handling
- 未定義ルート → `/` へリダイレクトまたは NotFound 表示。
- SW登録失敗 → コンソール警告のみでアプリ起動を継続。
- ガード判定エラー → allow=true をデフォルトとし、フロー阻害を回避。

## Testing Strategy
- Unit: StageGuard判定（各ルートでのredirect/allow）、EnsureActiveCycleStubがresolveすること。
- Integration: Routerが6ルートをレンダーし、未定義ルートで `/` に戻ること。
- PWA: build成果物に manifest と SW が含まれ、workbox runtime cache が空であること。
- Copy: `/dump` のコピーとCTAラベル、`/triage` の一言が表示されること。

## Security Considerations
- 認証・データ同期なし。SWに機密データを含めない。

## Performance & Scalability
- 軽量ビルドを優先。コード分割は不要（6画面のみ）。

## Migration Strategy
- S2で ensureActiveCycle と IndexedDB を導入する際、StageGuardとEnsureActiveCycleServiceの実装を差し替えるだけで済むようインターフェースを固定。

## Supporting References
- 調査詳細は `research.md` を参照。
