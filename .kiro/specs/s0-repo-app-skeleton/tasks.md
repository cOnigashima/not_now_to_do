# Implementation Plan

- [x] 1. ルーティングスケルトンを構成する
- [x] 1.1 AppShell と Router をセットアップし、6ルートとNotFoundを定義する
  - React Routerで `/`, `/dump`, `/triage`, `/decide`, `/result`, `/prev` を定義し、未定義は `/` へリダイレクトまたは簡易NotFound。
  - 直打ち・リロードでも画面が表示されるようベースシェルを返す。
  - _Requirements: 1.1, 1.2, 1.3_
- [x] 1.2 RootLayout に StageGuard を組み込み、順序を固定する
  - RootLayoutで StageGuard を呼び出し、許可されない場合 `/dump` にリダイレクト。
  - `/prev` への遷移は navigation state `fromExplicitLink: true` をチェックし、無い場合は `/dump` へ。
  - _Requirements: 2.1, 2.2_
- [x] 1.3 `/prev` へ遷移するリンクで明示フラグをセットする
  - Home（`/`）や Result（`/result`）から `/prev` へ進むボタン/リンクで `navigate('/prev', { state: { fromExplicitLink: true } })` を付与する。
  - ブラウザの戻る操作や直打ちではフラグが無い前提を確認する。
  - _Requirements: 2.1, 2.2_

- [x] 2. フロー進行状態を扱う（落ちないことを最優先）
- [x] 2.1 sessionStorage で StageProgress を保存・復元し、未初期化時は `/dump` に戻す
  - `dumpDone/triageDone/decideDone` をキー `imajanai-stage-progress` で保存・復元し、未初期化や破損時は常に `/dump` に戻す（白画面を防ぐことを優先）。
  - 後続S2でIndexedDBへ置き換え前提の暫定実装であることを明記する。
  - _Requirements: 1.2, 2.2_

- [x] 3. PWAベースライン（レベル2）を設定する
- [x] 3.1 vite-plugin-pwa 設定で静的プリキャッシュを有効化する
  - `registerType: 'autoUpdate'`, precacheにHTML/JS/CSS/manifest/iconsを含め、runtimeCachingは空。
  - `devOptions.enabled=false` とし開発時のSWを無効化。
  - _Requirements: 3.1_
- [x] 3.2 navigateFallback を設定しオフライン直打ちでもシェルを返す
  - `navigateFallback: '/index.html'` と `navigateFallbackAllowlist: [/^\\/.*$/]` を設定し、深いルート直打ちをシェルにフォールバック。
  - _Requirements: 3.2, 3.3_

- [x] 4. モバイル利用性の最小UIを用意する
- [x] 4.1 CTAが横スクロールなしで収まるレイアウトを構成する
  - 360–430px幅でCTAが1行に収まる縦積みレイアウトにし、押下フィードバックを即時表示。
  - 向き変更でもCTA可視性とタップ領域を維持する。
  - _Requirements: 4.1, 4.2, 4.3_
- [x] 4.2 ビジュアル完成度を求めず可視性のみ保証する
  - スタイリングは最小限とし、機能的可視性・操作性のみを満たせばよいことを確認。
  - _Requirements: 4.4_

- [x] 5. 誤解防止マイクロコピーを実装する
- [x] 5.1 /dump に「あとで管理しない…」コピーと「出しきった」CTAを表示する
  - 主要CTA付近に1行コピーを配置し、CTAラベルを「出しきった」とする。
  - _Requirements: 5.1, 5.2_
- [x] 5.2 /triage 開始時に一度だけ「深く考えなくていいよ」を表示する
  - triage画面初回表示時のみ文言を示し、追加の理由入力UIは出さない。
  - _Requirements: 5.3_

- [x] 6. テストと検証を行う
- [x] 6.1 ルーティングとガードの動作を確認する
  - 6ルートのレンダー、未定義ルートの `/` リダイレクト、`/prev` の明示選択判定を手動/自動で確認。
  - _Requirements: 1.1, 1.3, 2.1, 2.2_
- [x] 6.2 PWA設定を検証する
  - ビルド成果物にSW/manifestが含まれ、runtimeCachingが空かつnavigateFallbackが有効なことを確認。
  - オフラインモードで `/triage` 直打ちがシェルにフォールバックすることを確認。
  - _Requirements: 3.1, 3.2, 3.3_
- [x] 6.3 モバイル利用性とコピーを確認する
  - 360–430px相当のデバイスでCTA可視性・タップ応答を確認し、コピー（/dump, /triage）が表示されることを検証。
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 5.1, 5.2, 5.3_
