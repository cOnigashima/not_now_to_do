# Implementation Plan

- [x] 1. Dexie スキーマ v1 を定義する (P)
- [x] 1.1 meta/cycles/decision_runs/tasks/signals/side_quest_logs/cycle_archives/events(optional) を version(1) で作成し、主キーとインデックスを設定する (P)
  - tasks: 複合インデックス [runId+state] を張る。decision_runs: cycleId + createdAt で最新取得できるようにする。signals: runId、side_quest_logs: cycleId、cycle_archives: cycleId を主キー（1cycle=1archive）＋ closedAt インデックス。
  - _Requirements: 1_
- [x] 1.2 meta に schema_version を key='schema_version', value=1 で保存する (P)
  - DB初期化時に必ず書き込み、取得APIで値を返せることを確認する。
  - _Requirements: 1_

- [x] 2. Repository API を実装する
- [x] 2.1 getActiveCycle/rolloverAtomic/getLatestArchive/upsertTasks/listTasksByRun/listSideQuestLogs/getSchemaVersion をPromiseで提供する
  - 空DBでもnull/[]を返し例外にしない。rolloverAtomic は close→archive→open を内包する。
  - cycles.status を参照し active を1件だけ返すことを保証する。
  - _Requirements: 1, 2, 4_
- [x] 2.2 listSignals を実装し、データが無い場合は空配列を返す
  - signalsテーブルは作成するが、アーカイブには含めない方針をコードコメントで残す。
  - _Requirements: 1, 2_

- [x] 3. ensureActiveCycle サービスを非同期化して組み込む
- [x] 3.1 ensure(): Promise で active cycle を返し、なければ durationDays=7, TZ=Asia/Tokyo で作成する
  - status='active' を付与し、作成時は in-memory の inFlightPromise（単一フライト）で二重作成を防ぐ。
  - _Requirements: 3_
- [x] 3.2 期限外なら close→archive→open を実行する
  - [startAt, endAt)（DBフィールド名は camelCase で startAt/endAt に統一）を判定し、期限外なら rolloverAtomic で close→archive→open を行う。
  - _Requirements: 3, 4_

- [x] 4. Rollover & Archive の最小スナップショットを実装する
- [x] 4.1 focus_task(id/text, unfinishedフラグ) と skipped(id/text[]) のみを cycle_archives に保存する
  - cycle_archives は cycleId を主キーとし 1cycle=1archive を保証する。archive書き込み時に cycles.status を closed に更新する。
  - _Requirements: 4_

- [x] 5. デバッグユーティリティを実装する (P)
- [x] 5.1 ping(): サンプルtaskを追加・読み出しできることを確認し、例外を制御する (P)
  - IndexedDB不可やopen失敗時はcontrolled errorを返す。
  - _Requirements: 5_
- [x] 5.2 getStats(): schema_version と各テーブル件数を返す (P)
  - 主要テーブル（tasks/cycles/cycle_archives）の件数を返す。空テーブルでも0件を返し、例外にしない。
  - _Requirements: 5_

- [x] 6. テストを追加する
- [x] 6.1 Repository 基本動作をテストする（createCycle/getActiveCycle/upsertTasks/listTasksByRun）
  - active statusが1件のみ返ること、空DBでnull/[]になることを確認。
  - _Requirements: 1, 2_
- [x] 6.2 ensureActiveCycle の期限外ロールオーバーをテストする
  - 期限切れで close→archive→open が行われ、archive payloadが最小構成で保存されること。
  - _Requirements: 3, 4_
- [x] 6.3 Debugユーティリティをテストする
  - pingが往復できること、getStatsがschema_versionと件数を返すこと、IDB不具合時にcontrolled errorになること。
  - _Requirements: 5_
