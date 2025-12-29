# 要件ドキュメント

## プロジェクト説明（入力）
S0: Repo & App Skeleton — 画面ルーティングが通り、モバイルで最低限動作する“殻”を作る。
- 6ルート：`/`, `/dump`, `/triage`, `/decide`, `/result`, `/prev` を React Router で構成し、リロードや直打ちでも破綻しない。
- 画面は仮UIでよく、ボタンで次へ進めればOK。
- PWA=2（静的アセットのみプリキャッシュ）。SWの詳細は後付け可。
- スマホで各URLにアクセスでき、最低限のナビゲーションが成立すること。

## 要件

### Requirement 1: ルーティングスケルトン
**Objective:** As a mobile user, I want eachルートが安定表示されること, so that リロードや直打ちでも迷わず進める。

#### Acceptance Criteria
1. When user navigates to `/`, `/dump`, `/triage`, `/decide`, `/result`, `/prev` via address bar or in-app link, the App Shell shall render該当スクリーンのプレースホルダをエラーなく表示する。
2. When user reloads any defined route, the App Shell shall 再度同じルートを404や白画面なしで描画する。
3. If user accesses an undefined route, the App Shell shall redirect to `/` または制御されたNotFound表示でクラッシュを防ぐ。

### Requirement 2: フロー順序とガード
**Objective:** As a user, I want 固定順序で進むナビゲーション, so that 決断フローが破綻しない。

#### Acceptance Criteria
1. When user taps the Next CTA on a screen, the App Shell shall 遷移順を基本として `/` → `/dump` → `/triage` → `/decide` → `/result` → `/` に設定し、`/prev` はユーザーが明示選択したときのみ遷移可能とする。
2. When user deep-links to `/triage`, `/decide`, `/result`, or `/prev` without前段ステップ完了記録, the App Shell shall redirect to 最も手前の許可ステップ（S0では `/dump` を既定とする）。
3. While ensureActiveCycle guard is not yet実装完了, the App Shell shall 応答を成功扱いで返しナビゲーションを阻害しないスタブを提供する。

### Requirement 3: PWAベースライン（レベル2）
**Objective:** As a user, I want 初回以降オフラインでも殻が開くこと, so that 電波が不安定でも体験が途切れない。

#### Acceptance Criteria
1. When the build is generated, the Service Worker shall precache 静的アセット（HTML/JS/CSS/manifest/icons）を含むが runtime cache は持たない。
2. When user is offline after a successful initial load, the App Shell shall serve `/` のシェルを precache から返す。
3. If network is unavailable during in-app navigation, the App Shell shall 既にロード済みのシェルを保持し致命的エラーを出さない。

### Requirement 4: モバイル利用性
**Objective:** As a mobile user, I want タップしやすく崩れないUI, so that 片手でも進める。

#### Acceptance Criteria
1. While viewport width is between 360px and 430px, the App Shell shall ナビゲーションCTAを横スクロールなしで表示する。
2. When device orientation changes between portrait and landscape, the App Shell shall ナビゲーションCTAの可視性とタップ可能領域を維持する。
3. If user taps a CTA on a touch device, the App Shell shall フィードバック（遷移または押下状態）を即座に示し、無反応状態を避ける。
4. The App Shell shall 視覚的な完成度やスタイリング品質を本要件の対象外とし、機能的な可視性と操作可能性のみを保証する。

### Requirement 5: 誤解防止マイクロコピー（殻段階）
**Objective:** As a first-time user, I want 30秒で「管理ツールではない」と理解する, so that ToDo管理への誤解を避ける。

#### Acceptance Criteria
1. When `/dump` loads, the App Shell shall 表示テキスト「あとで管理しない。今じゃないを決めるために書く。」を主要CTA付近に1行で示す。
2. When `/dump` shows its CTA, the App Shell shall ラベルを「出しきった」とし「保存/管理」系ワードを用いない。
3. While triage flow has not started, the App Shell shall avoid 追加の理由入力UIを表示せず、説明を増やさない。
