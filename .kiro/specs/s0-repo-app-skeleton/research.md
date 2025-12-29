# Research & Design Decisions

---
**Purpose**: S0の設計を支える調査メモと意思決定のログ。
---

## Summary
- **Feature**: s0-repo-app-skeleton
- **Discovery Scope**: Simple Addition（新規だが骨組みのみで複雑性低）
- **Key Findings**:
  - PWAレベル2（静的アセットのみプリキャッシュ、runtime cacheなし）＋ `navigateFallback: '/index.html'` でオフライン直打ちにもシェルを返せる。
  - StageProgressは sessionStorage に最小永続化することでリロード時もステージを維持し、要件1/2の解釈ズレを防ぐ。
  - RootLayout + 段階ガードでフロー順序を構造的に担保し、`/prev` は state フラグによる明示選択のみ許可。

## Research Log

### PWAレベル設定
- **Context**: オフライン対応の範囲をどこまで含めるか。
- **Sources Consulted**: Vite PWA Plugin公式、Workboxガイド（オフラインfallback例）。
- **Findings**: precacheに静的アセットのみを含めればSWデバッグ負荷が低い。runtime cacheを持たない構成がMVPに十分。加えて `navigateFallback: '/index.html'` を設定すればオフライン直打ちでもシェルを返せる。
- **Implications**: `vite-plugin-pwa` を`registerType: autoUpdate`程度で導入し、`workbox.runtimeCaching=[]`, `navigateFallback='/index.html'`, `navigateFallbackAllowlist=/^\\/.*$/` を設定。manifest/iconsは生成。

### ルートガード戦略
- **Context**: フロー順序維持と直打ち/リロード耐性。
- **Findings**: RootLayoutで共通ガードを走らせ、ステップごとのStageGuardで前段完了を確認する。進行状態は sessionStorage に保存しリロードでも維持。`/prev` は navigation state のフラグで明示選択を判定。S0ではCycle活性確認はスタブで常に通す。
- **Implications**: guardsは副作用を持たず、判定結果だけでリダイレクト。後続S2で ensureActiveCycle を実装した際も差し替えが容易。

### モバイル視認性
- **Context**: S0ではUI骨だけ作るがタップできないと進行テストが不能。
- **Findings**: 最小幅360pxを前提にCTAを1行で収める。押下フィードバックはCSSで最小限に。
- **Implications**: コンポーネントは縦積み・余白小でOK。スタイリング完成度は要件外と明記。

## Architecture Pattern Evaluation
| Option | Description | Strengths | Risks / Limitations | Notes |
|--------|-------------|-----------|---------------------|-------|
| Simple SPA with Route Guards | React RouterでRootLayout+guards構成 | 実装が軽い、順序制約を構造で担保 | guardのダミー差し替え漏れリスク | MVPに最適 |
| Nested Layout per Stage | ステージごとにレイアウト分割 | 役割明確、将来拡張しやすい | S0では分割過剰 | 将来S3以降で検討 |

## Design Decisions
### Decision: PWAレベル2固定
- **Context**: オフライン対応範囲を決めたい。
- **Alternatives Considered**: runtime cacheを持つ(level3相当) / SW無し。
- **Selected Approach**: 静的アセットのみprecaching。runtime cacheなし。
- **Rationale**: バグ調査容易・MVPの「軽さ」と整合。
- **Trade-offs**: オフライン初回起動不可、動的取得は都度ネット依存。
- **Follow-up**: 同期・バックアップ実装時にruntime cache検討。

### Decision: RootLayout + StageGuard構成
- **Context**: 順序強制とリロード耐性。
- **Alternatives Considered**: ページ単体でuseEffectガード / URLクエリ依存の判定。
- **Selected Approach**: RootLayoutでcommon guard、StageGuardで前段完了確認。`/prev`は明示選択のみ許可。
- **Rationale**: 構造で担保し、将来の状態管理差し替えが容易。
- **Trade-offs**: S0では状態が薄いため若干過剰だが、後続S3+と整合。
- **Follow-up**: ensureActiveCycle 実装時にStageGuardの依存を差し替え。

## Risks & Mitigations
- guardスタブ差し替え漏れ → S2でチェックリストに入れる。
- SWキャッシュ汚染 → `devOptions.enabled=false`で開発時はSW無効、`workbox.cleanupOutdatedCaches=true`。
- コピー未設定で誤解が残る → /dumpテキスト・CTA文言を最低限ハードコード。

## References
- Vite PWA Plugin docs（静的precaching設定の例）
- React Router v6 docs（`createBrowserRouter` と loader/redirect）
