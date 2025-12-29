# Research & Design Decisions

## Summary
- **Feature**: s1-storage-indexeddb-schema
- **Discovery Scope**: Extension（S0のPWA殻にStorage層を追加）
- **Key Findings**:
  - Dexieを使い、metaテーブルに schema_version=1 をkey/valueで保存するのがシンプル。
  - ensureActiveCycleは非同期API（Promise）で提供し、UIガードからawaitする設計が最も整合的。
  - Archivesは最小スナップショット（focus id/text と skipped id/text）のみ格納し、signalsはS1では持たないことでスコープを抑える。
  - cyclesにstatusを持たせactive/closedを明示し、activeは常に1件。二重作成防止はmutexまたはDexieトランザクションで行う。

## Research Log
### Dexie構成とスキーマ刻み
- **Context**: テーブル定義とバージョン管理をどう持つか。
- **Findings**: Dexieのversion(1).storesで各テーブルを定義し、metaテーブルに schema_version を保存するとマイグレーション時の確認が容易。
- **Implications**: 次バージョン以降は version(2) で拡張し、metaの値も2に更新する慣習に揃える。

### ensureActiveCycleの非同期契約
- **Context**: UIガードとの接続形態。
- **Findings**: IndexedDBアクセスは非同期のため、サービスはPromise前提とし、呼び出し側がawaitする方が例外処理を一元化しやすい。
- **Implications**: RootLayoutのガードも非同期化可能。S0の同期ガードは段階的に置き換える。

### Archiveスコープの最小化
- **Context**: S1でどこまで履歴を持つか。
- **Findings**: focus結果とskipped最小情報（id/text）のみ格納すれば要件4を満たし、signalsや詳細ログはS2+で拡張可。
- **Implications**: cycle_archivesのpayloadを小さく保ち、将来versionで拡張する余地を残す。

## Design Decisions
### Decision: schema_versionをmetaに保存
- **Selected**: metaテーブルに key/value 形式で `schema_version: 1` を格納。
- **Rationale**: Dexie以外でも参照しやすい。
- **Trade-offs**: key/valueのため型安全性は低いが単純。

### Decision: ensureActiveCycleはPromise API
- **Selected**: async関数として公開し、UIガードはawaitする。
- **Rationale**: IndexedDBアクセスと整合し、エラーをcatchしやすい。

### Decision: Archivesは最小スナップショット
- **Selected**: focus_task(id/text)、skipped(id/text)のみ保存。
- **Rationale**: S1スコープを抑制し、将来versionでsignals等を追加。

## Risks & Mitigations
- Dexie open失敗 → controlled errorを返しUIクラッシュを防ぐ（Req5で担保）。
- バージョンアップ時の破壊的変更 → meta.schema_versionで検出、必要ならクリアやマイグレーションを実装。
- 非同期ガードでのUX遅延 → ensureActiveCycleはキャッシュされたactiveCycleを返し、必要時のみロールオーバーを実行。

## References
- Dexie公式 docs: Versioningとstores定義
- IndexedDB best practices: metaキーでのバージョン管理例
