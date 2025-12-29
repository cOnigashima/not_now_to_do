# Implementation Plan

- [x] 1. /dump レイアウトを再構成する
- [x] 1.1 上部メッセージ／中央リスト／下部固定入力エリアの構成にする
  - リストはスクロール可能にする。
  - _Requirements: 1.9_
- [x] 1.2 画面タイトルと既存コピーを維持する
  - タイトルは「吐き出す」。
  - マイクロコピーとCTAラベルはS0準拠。
  - _Requirements: 1.7, 1.8_
- [x] 1.3 キャラクター＋吹き出しを表示する
  - 短文でよい。タスク有無で文言を変えてよい。
  - _Requirements: 1.10_

- [x] 2. 入力と一覧を整える
- [x] 2.1 入力欄（1行）と追加動作を実装する
  - Enter または CTA で追加。
  - 追加前に trim、空なら無視。
  - 追加後は入力をクリア。
  - _Requirements: 1.1, 1.2, 1.3_
- [x] 2.2 /dump の一覧を表示する
  - state=`DUMPED` のみを表示。
  - _Requirements: 1.4, 1.5_
- [x] 2.3 タスクの削除を実装する
  - UIから削除でき、一覧から消える。
  - _Requirements: 1.6, 3.4_

- [x] 3. DecisionRun と Task の永続化を実装する
- [x] 3.1 DecisionRun の再利用ルールを実装する
  - 当cycleの最新 status=`dump` があれば再利用、なければ新規作成。
  - _Requirements: 2.1, 2.2, 2.3_
- [x] 3.2 Task を DUMPED で保存する
  - decisionRunId を必須で保存。
  - _Requirements: 2.4, 2.5_
- [x] 3.3 /dump の復元処理を実装する
  - DecisionRun + tasks を読み込み、UIに反映。
  - _Requirements: 3.1, 3.2_
- [x] 3.4 削除を永続化に反映する
  - リロード後に復活しない。
  - _Requirements: 3.4_

- [x] 4. 進行状態と遷移を接続する
- [x] 4.1 「出しきった」で StageProgress を更新する
  - `imajanai-stage-progress` の dumpDone=true を保存。
  - _Requirements: 4.1, 4.3_
- [x] 4.2 /triage へ遷移する
  - リスト空でも遷移可。
  - _Requirements: 4.2_

- [x] 5. エラーハンドリングを追加する
- [x] 5.1 永続化失敗時のエラー表示を行う
  - 入力を無効化し、クラッシュさせない。
  - _Requirements: 3.3_

- [x] 6. 動作確認
- [x] 6.1 リロードで復元されることを確認する
- [x] 6.2 /dump → /triage 遷移が維持されることを確認する
