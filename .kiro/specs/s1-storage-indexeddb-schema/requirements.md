# 要件ドキュメント

## プロジェクト説明（入力）
S1: Storage (IndexedDB) & Schema — DexieでクライアントローカルDBを作り、Cycle/DecisionRun/Task/Signals/SideQuestLog/CycleArchive/events(optional) のスキーマを定義する。schema_version=1 を保存し、Repository APIを用意する。ensureActiveCycle はダミーではなくロールオーバーまで含めて動作する前段準備。DB疎通確認用のデバッグ関数を持つ。

## 要件

### 要件 1: IndexedDB スキーマ定義
**目的:** ドメインに対応したテーブルを定義し、データを一貫して保存できること。

#### 受け入れ条件
1. DB初期化時に meta テーブルへ schema_version を key=`schema_version`, value=`1` で保存すること。
2. meta, cycles, decision_runs, tasks, signals, side_quest_logs, cycle_archives, events(optional) を作成し、主キーを定義すること。
3. アクティブCycleやDecisionRun参照に必要なインデックスを用意すること（例: tasks の [runId+state] 複合）。
4. cycles は status: 'active'|'closed' を持つこと。
5. decision_runs は createdAt を持つこと。
6. cycle_archives は closedAt を必須とし、closedAt で直近取得できるようにすること。
7. decision_runs.status は `dump` | `triage` | `decide` | `decided` を使用すること（`result` は使わない）。
8. cycles.createdAt は必須とすること。

### 要件 2: Repository API
**目的:** 型安全なRepository APIを提供し、UI層がDB詳細に依存しないこと。

#### 受け入れ条件
1. アクティブCycleの取得時、空DBでも例外を出さず null を返すこと。
2. DecisionRunに紐づくTaskを保存でき、runId と state で検索できること。
3. signals / side_quest_logs の取得で、未存在の場合は空配列を返すこと。

### 要件 3: ensureActiveCycle の基盤
**目的:** アクティブなCycleが常に存在し、画面遷移前に破綻しないこと。

#### 受け入れ条件
1. アクティブCycleが無い場合、durationDays=7, TZ=Asia/Tokyo で新規Cycleを非同期で作成すること。
2. 現在時刻が [startAt, endAt) の範囲外なら、close→archive→open を非同期で実行すること。
3. ensureActiveCycle は Promise API で提供され、呼び出し側が await できること。
4. 既存のアクティブCycleがある場合は重複作成しないこと。
5. cycles は status=‘active’ が常に最大1件となること（close時にclosedへ更新）。

### 要件 4: Rollover & Archive 保存
**目的:** ロールオーバー時に前回の状態を残し、履歴を後で参照できること。

#### 受け入れ条件
1. close時に cycle_archives へ最小スナップショット（focus_taskがあれば id/text、skipped は id/text 配列のみ）を保存すること。signals はS1対象外。
2. 未完のfocusは「終われなかった」フラグを付与して保存できる構造にすること。
3. skipped tasks は自動で持ち越さず、再投入は明示操作でのみ行うこと。
4. S1時点でfocus/skippedが未確定の場合は空で保存してよい（後続S4/S5で拡張）。

### 要件 5: DB疎通デバッグ
**目的:** デバッグ用の疎通確認で、スキーマ破綻を早期に検知できること。

#### 受け入れ条件
1. デバッグ関数でサンプルtaskを追加・読み出しでき、例外を出さないこと。
2. デバッグ表示で schema_version と主要テーブル件数（tasks/cycles/cycle_archives）を確認できること。
3. IndexedDBが利用不可/オープン失敗の場合は制御されたエラーを返し、アプリがクラッシュしないこと。
