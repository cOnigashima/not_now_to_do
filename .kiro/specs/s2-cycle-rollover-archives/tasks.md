# Implementation Plan

- [x] 1. RolloverAtomic を実装する (P)
- [x] 1.1 Repository.rolloverAtomic(trigger): Promise<Cycle> で close+archive+newCycle を1トランザクションにまとめる (P)
  - 旧activeを status=closed, closedAt 設定、cycle_archives に最小スナップショットを書き込み、新activeを status=active で挿入（返り値は new active）。
  - cycle_archives は cycleId 主キー＋ closedAt インデックス。closedAt を必ず保存する。
  - DecisionRun が無い場合は focus_task なし、skipped は [] とする。
  - _Requirements: 1, 2, 3, 6_

- [x] 2. EnsureActiveCycle を single-flight で差し替える
- [x] 2.1 ensure() で inFlight Promise を共有し、期限切れ/未存在時は rolloverAtomic を呼ぶ
  - now ∉ [startAt, endAt) なら manual/auto 区別なく rolloverAtomic(trigger) を実行し、その結果の new active を返す。
  - _Requirements: 1, 2, 6_

- [x] 3. アーカイブ取得APIを実装する
- [x] 3.1 getLatestArchive(): closedAt desc で1件取得し、空なら null を返す
  - cycle_archives は cycleId 主キー＋ closedAt インデックスを利用。
  - _Requirements: 3, 4_

- [x] 4. /prev UI を更新する
- [x] 4.1 最新アーカイブを表示し、focus_task と skipped をレンダする
  - アーカイブ無しの場合は空状態表示。
  - _Requirements: 4_
- [x] 4.2 再投入ボタンを追加（任意）し、選択タスクを現在の dump に複製する
  - 再投入は明示操作のみ。S2では単純複製（メモリ/既存RepoのAPIに合わせる）。
  - _Requirements: 4_

- [x] 5. イベントログ（任意）を記録する (P)
- [x] 5.1 rolloverAtomic 完了後にTx外で events に type='rollover' を append する (P)
  - ログ失敗は無視し、ロールオーバーをブロックしない。
  - _Requirements: 5_

- [x] 6. エラーハンドリング/復帰を実装する
- [x] 6.1 archive書き込み失敗時は旧activeを維持しエラーを返す
  - _Requirements: 6_
- [x] 6.2 newCycle作成失敗時は新activeを確保するかエラーで再試行指示を返す
  - _Requirements: 6_

- [x] 7. テストを追加する
- [x] 7.1 rolloverAtomic が atomic に動くことをテストする
  - archive書き込みをモック失敗させ、旧activeが残ることを確認。
  - 正常系で archive と newActive が作られ、closedAt が設定されること。
  - _Requirements: 1, 2, 3, 6_
- [x] 7.2 single-flight ensureActiveCycle をテストする
  - 並列呼び出しで新Cycleが1件しか作られないこと。
  - _Requirements: 2, 6_
- [x] 7.3 getLatestArchive と /prev 表示をテストする
  - アーカイブ有/無の両ケースで正しい表示・空状態になること。
  - _Requirements: 3, 4_
- [x] 7.4 イベントログがロールオーバーをブロックしないことをテストする (P)
  - events 挿入を失敗させても rollover が完了すること。
  - _Requirements: 5_

- [x] 8. 手動トリガを開発用に用意する (P)
- [x] 8.1 DebugService.rolloverNow() を実装し、手動で rolloverAtomic('manual') を呼べるようにする (P)
  - UIには露出しない開発用フックとする。
  - _Requirements: 1_

- [x] 9. 手動確認
- [x] 9.1 /prev が最新アーカイブを表示できる
- [x] 9.2 再投入で /dump に DUMPED が追加される
