# 要件ドキュメント

## プロジェクト説明（入力）
S4: DecisionRun – Triage — `/triage` で DUMPED タスクをカード単位で「外す／残す」に振り分け、Undo 無制限で誤操作を戻せる。振り分け結果は IndexedDB に保存し、完了条件を満たしたら Decide フェーズへ進める。

## 要件

### Requirement 1: 対象データの取得と DecisionRun 紐付け
**Objective:** dump で吐いたタスクだけを triage し、同一 DecisionRun 内で結果を完結させたい。

#### Acceptance Criteria
1. `/triage` 入場時に active cycle を取得し、その cycle の最新 DecisionRun (status=`dump` または `triage`) を用いる。最新とは createdAt 降順の先頭とし、status=`triage` があればそのまま再開する。存在しない場合は空状態を表示し `/dump` への導線を出す。
2. 対象タスクは当該 DecisionRun の state=`DUMPED` のものに限定し、createdAt 昇順でキュー化する。
3. 既に state が `SKIPPED`/`CANDIDATE` のタスクはリスト表示だけに用い、キューに混ぜない。表示は件数＋簡易リストにとどめ、編集や完了操作は提供しない。

### Requirement 2: OUT/IN 操作による状態更新
**Objective:** 1枚ずつ「外す(OUT) / 残す(IN)」を決め、結果を永続化したい。

#### Acceptance Criteria
1. OUT 操作で対象タスクの state を `SKIPPED` に更新し、IndexedDB に保存する。
2. IN 操作で対象タスクの state を `CANDIDATE` に更新し、IndexedDB に保存する。
3. 状態更新はすべて repository 経由で行い、UI は更新後の件数（残キュー / CANDIDATE / SKIPPED）を即時反映する。
4. OUT/IN はボタンまたはスワイプ（どちらでも可）で実行でき、モバイル操作に適した1枚カード UI で提示する。

### Requirement 3: Undo（無制限）
**Objective:** triage 中の誤操作をいつでも戻せるようにしたい。

#### Acceptance Criteria
1. `/triage` 画面滞在中は Undo を無制限に実行できる。
2. Undo は直近の OUT/IN 操作ログ（taskId, prevState, nextState）をスタックで保持し、1ステップずつ巻き戻して IndexedDB に反映する。
3. Undo で `DUMPED` に戻ったタスクはキュー先頭に戻し、再度 OUT/IN できる。

### Requirement 4: 完了条件と遷移
**Objective:** 仕分けが十分終わったら decide フェーズへ自動で進みたい。

#### Acceptance Criteria
1. キューが空になるか、`CANDIDATE` が 5 件に到達した時点で triage を完了とみなし、現在表示中カードを含む残余の `DUMPED` をすべて `SKIPPED` に自動更新する。
2. 完了時の処理順は (a) 残 `DUMPED` → `SKIPPED` 更新 (b) DecisionRun.status を `decide` に更新 (c) StageProgress を `{ dumpDone: true, triageDone: true, decideDone: false }` で保存 (d) `/decide` へ遷移 とする。
3. DecisionRun.status は triage 開始時に `triage`、完了時に `decide` に更新する。

### Requirement 5: UX トーンとガード
**Objective:** 迷わせず反射的に振り分けられる体験を崩さない。

#### Acceptance Criteria
1. 画面冒頭に一度だけ「深く考えなくていいよ。」を表示し、追加の説明は増やさない。
2. Stage guard は dumpDone=false で `/triage` を直打ちした場合 `/dump` に戻し、`/decide` へは triageDone=true のときだけ進める（それ以外は `/dump` に戻す）。
3. エラーが発生しても白画面にならず、短いメッセージで入力を止めるか再試行を促す。

## 非対象（Non-Goals）
- スコアリングや Signal 記録（S5 で実装）。
- CANDIDATE の並び替え・優先度付け。
- Undo の永続化（セッション外では復元しない）。
