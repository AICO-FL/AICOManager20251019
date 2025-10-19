# AICO Management System — セットアップ/運用ガイド

この文書は本リポジトリのセットアップ、運用、機能、ログ運用、トラブルシューティングまでを日本語で網羅的に説明します。

## 対象環境
- Node.js 18 以上
- npm 9 以上
- PostgreSQL 14 以上
- OS: Windows/Linux/macOS（本手順はすべてで動作）

## リポジトリ構成（主要）
- `server/` バックエンド（Express + Prisma）
- `src/` フロントエンド（React + Vite）
- `prisma/` Prisma スキーマ/マイグレーション/Seed
- `logs/` ログ出力ディレクトリ（自動生成）
- `uploads/` アップロードファイル格納先
- `dist/` ビルド成果物（自動生成）

## セットアップ手順
### 1) 依存関係のインストール
```bash
npm install
```

### 2) 環境変数
`.env` を作成して必要な値を設定してください。例:
```env
# Database
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/aico_management"

# JWT
JWT_SECRET="change-me-please"
JWT_EXPIRES_IN=24h

# External services (必要に応じて)
CHATWORK_API_KEY=""
SMTP_HOST=""
SMTP_PORT=587
SMTP_USER=""
SMTP_PASS=""

# Dify (先生モードのバックエンド呼び出し)
DIFY_API_URL=""   # 例: https://api.dify.example/v1/workflows/run
DIFY_API_KEY=""

# ログレベル（任意）
LOG_LEVEL=info
```

### 3) データベース準備
一括実行（DB未作成なら作成→migrate→generate→seed まで）:
```bash
npm run db
```

手動実行の場合
PostgreSQL にデータベース作成:
```sql
CREATE DATABASE aico_management;
```
マイグレーション/Seed 実行:
```bash
npx prisma migrate deploy
npm run db:reset   # 初期化+生成+seed（必要に応じて）

Seed の初期ユーザー/データ:
- 管理者: `admin` / `admin123`（初回ログイン後に必ず変更）
- テストユーザー/端末/テンプレート/アクション/先生モードスクリプト
  - `system_settings` 初期値:
    - `gpt_server_url`: `https://status.openai.com/api/v2/summary.json`
    - `dify_server_url`: `http://aicomanage.f5.si/`
    - `tts_server_url`: `http://aicomanage.f5.si:5001/status`
```

## ビルド/起動
### 本番ビルド
```bash
npm run build  # フロント( Vite ) + サーバ( TypeScript ) をまとめてビルド
```

### サーバ起動
```bash
npm run start  # dist/server/index.js を起動（ポート 3000）
```
アクセス: `http://localhost:3000`

## フロントエンドの主な機能
- ダッシュボード: サーバ状態、会話統計（今日/週/月）、端末稼働状況
- 会話ログ: 端末・期間（レンジピッカー）・キーワードで検索、CSV ダウンロード
- AICO端末管理: 追加/削除、強制発話、挨拶メッセージ設定
- アクション管理: キーワード一致で通知/モーション/表情/メール/Webhook などを実行
- 通知テンプレート管理
- 先生モード: スクリプトの登録/実行/停止（画像/動画/待機/質問など）
- ユーザー設定
- レスポンシブ対応（スマホ/タブレット/PC）

左上ロゴ:
- ルート直下の `logo.png` を自動表示（なければ "AICO" テキストにフォールバック）

## バックエンド API（概要）
すべて `/api` プレフィックス。
- 認証系: `/api/auth/*`
- 端末: `/api/terminals`（メッセージ受信、強制発話、挨拶設定、先生モード質問）
- 会話: `/api/conversations`（一覧、ダウンロード、時間別統計 `/hourly-stats`）
- ファイル: `/api/files/*`（クライアント/サーバファイル一覧、アップロード、ダウンロード、削除）
- アクション/テンプレート/ユーザー: `/api/actions|templates|users` など
- システム: `/api/system/server-settings`（Dify/TTS/GPT ステータスURL設定）、`/api/system/server-status`（サーバ死活監視サマリ）
 - 先生モード: `/api/teacher/*`（開始/停止/実行状況）
 - 先生モード可否応答（端末→サーバ）: `POST /api/terminals/:id/teacher-ready`

ヘルスチェック: `/api/health`

## サーバ状態監視（Dify/TTS/GPT）
- バックエンドが各サーバに GET して到達性と内容を確認
- Dify 応答（`{"welcome":"Dify OpenAPI", ...}`）なども判別
- 308/リダイレクト/CORS の影響を受けない
- インシデント重複抑止: オフライン検知/復旧を1回のみログ
 - TTSは `http://aicomanage.f5.si:5001/status` の JSON 形式を厳密検証（型が一致すれば online）

## 会話統計
- 今日の会話数（時間別）: `/api/conversations/hourly-stats`（端末指定は `?terminalId=...`）
- 週/月の統計はフロントで日次集計

## ログ運用（重要）
ログは `logs/` に出力。すべて 10MB 超で自動ローテーション・zip 圧縮、日次分割、30日保持。

- アプリ全体（軽量）
  - `combined-%DATE%.log`: warn 以上のみ
  - `error-%DATE%.log`: エラー
- カテゴリ別（詳細）
  - `http-%DATE%.log`: HTTP（静的/ヘルスの200系は抑制、4xx=warn, 5xx=error）
  - `conversations-%DATE%.log`: 会話受信/処理/強制発話
  - `actions-%DATE%.log`: アクション実行詳細
  - `terminals-%DATE%.log`: 端末イベント
  - `files-%DATE%.log`: ファイルアップロード/操作
  - `system-%DATE%.log`: 認証/設定変更など
  - `dify-%DATE%.log` / `dify-error-%DATE%.log`: Dify 情報/エラー

インシデント重複抑止:
- サーバ死活監視（Dify/TTS/GPT）: 同じ障害は1回のみ記録、復旧時に1回記録
- 端末の OFFLINE/ONLINE も同様の適用が可能（必要に応じて拡張）

## 端末オンライン／先生モード（重要）
- 端末のオンラインは SSE 接続で判定。端末（デバイス）は `GET /api/sse/{terminalId}?device=1` で接続。
- 接続中は `ONLINE`、切断/タイムアウトで `OFFLINE`。
- 先生モード:
  - 端末オフライン時は開始不可（400）。
  - デバイスSSE切断/端末OFFLINE/例外/タイムアウトなど、状況を問わず即停止・クリーンナップ。
  - 多重実行防止（起動ガード＋実行トークン）。
  - 実行中の進行状況（スクリプト名/行 X/Y）を1秒毎にUIで表示。
  - Dify応答は先生モード中は常に SSE `type=teacher` で配信。
  - 開始時にリアルタイム・ハンドシェイクを実施（サーバ→端末へ確認、端末→サーバへ可否応答）。

### 先生モード開始時のリアルタイム・ハンドシェイク
1. 管理画面から「先生モード開始」を実行すると、サーバは SSE で端末へ確認イベントを送信します。
   - 送信内容: `type=teacher`, `message='先生モードを開始してもよいですか？'`, `content='ready_check'`
2. 端末（AICOデバイス）は現在の会話状態を自前ロジックで判定し、以下のAPIに1回だけ応答します。
   - `POST /api/terminals/:id/teacher-ready`
   - Body（受け入れ可）: `{ "ready": true }`
   - Body（受け入れ不可）: `{ "ready": false, "reason": "通常会話中です" }`
3. サーバはこの応答のみをもとに、先生モード開始可否を決定します。
   - OK ならスクリプト実行開始
   - NG または 10 秒タイムアウトで 400 エラーを返却（`reason` があればメッセージに反映）

補足:
- サーバは会話中かどうかの判定ロジックを持ちません。判定は端末側に委譲します。
- キャッシュは使いません。開始時の1回の応答のみを採用します。

## アップロード/静的ファイル
- アップロード先: `uploads/`（バックアップ推奨）
- ルート `logo.png`: `GET /logo.png` で提供、ヘッダーに表示

## よくあるエラー/対処
- 画面が白い/グラフで `.map is not a function`:
  - 未定義 API に SPA が `index.html` を返す問題は API 404 を JSON 応答に修正済み
  - 統計取得は `/api/conversations/hourly-stats` 実装済み
- Dify/TTS が「ダウン中」表示:
  - サーバ側で GET 判定に変更済み。URL設定を `/settings` から確認。リダイレクト先/プロキシ配下URLに注意
  - TTS は `/status` を末尾に付与（自動正規化あり）。提示の JSON 形式で返る必要あり
- カレンダー（日付レンジ）が閉じてしまう/再選択できない:
  - 完全制御のレンジピッカーを実装。始点→終点の2クリックで確定。確定後は再度クリックで開いてやり直し可能

## セキュリティ/運用のベストプラクティス
- 初回ログイン後に管理者パスワード変更
- `.env` は安全に保管し、`JWT_SECRET` は十分強力な値
- DB バックアップ運用（`pg_dump`）、`uploads/` の定期バックアップ
- OS/Node/npm/依存パッケージの定期更新（`npm audit fix`）

## スクリプト
- 開発用ホットリロード（必要に応じて）
```bash
npm run dev
```
- DB まるごと再作成（注意: 既存データ消去）
```bash
npm run db:reset
```

## ライセンス/問い合わせ
- ライセンス: リポジトリの規定に従います
- 問い合わせ: プロジェクト管理者まで