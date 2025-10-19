# AICO 先生モード 仕様・実装ドキュメント（最新）

このドキュメントは先生モードの実装・API・端末連携（SSE）・管理画面の挙動を網羅的に説明します。

## 1. 全体像

```
[管理画面(React)]  ⇄  [サーバ(Express)]  ⇄  [AICO端末(Device)]
      │                      │                     │
   スクリプトCRUD         先生モード実行        SSE購読/応答
   実行開始/停止       Difyとの連携           UI表示/入力
   進行状況表示         端末状態監視           ハンドシェイク
```

### 1.1 役割
- 管理画面（Admin）: スクリプト管理と開始/停止、実行状況の表示。
- サーバ（Server）: スクリプトの解釈・配信、端末状態監視、Dify応答処理、SSE中継。
- 端末（Device）: SSE受信・表示・操作入力（読み上げ完了、先生モード可否、質問送信）。

## 2. スクリプト仕様

### 2.1 構文
```plaintext
# 例: 英語レッスンスクリプト
こんにちは、今日は英語の勉強をしましょう。
[5]
[image:https://example.com/image1.jpg]
[10]
この画像について、どう思いますか？
[質問]
そうですね。では次に進みましょう。
```

### 2.2 制御記法
- [n]: n秒待機（1〜60）
- [image:URL]: 画像表示
- [video:URL]: 動画表示
- [質問]: 質問モードに入る

### 2.3 バリデーション
`server/controllers/teacherController.ts` の `validateScriptFormat` で検証:
- URLは有効な形式のみ許可
- 待機秒数は1〜60
- 未知の制御記法はエラー

## 3. 主要エンドポイントと保護

`server/routes/index.ts` で `/api` にマウント。以下はすべて認証が必要（`authenticate`）。

### 3.1 先生モード管理（Admin側）: `/api/teacher`
- GET `/` スクリプト一覧（実行中フラグ含む）
- POST `/` スクリプト作成 `{ name, content, terminalId }`
- PUT `/:id` スクリプト更新
- DELETE `/:id` スクリプト削除
- POST `/:scriptId/start` 実行開始
- POST `/:scriptId/stop` 実行停止
- GET `/runtime/:terminalId` 実行状況の取得

レスポンス例（runtime）:
```json
{
  "terminalId": "t-xxx",
  "scriptId": "s-xxx",
  "scriptName": "レッスン1",
  "currentLine": 12,
  "totalLines": 30,
  "isRunning": true
}
```

### 3.2 端末（Device）: `/api/terminals`
- POST `/:id/message` 端末→サーバ（音声認識/メッセージ等、添付ファイル任意）
- POST `/:id/force-speak` 管理側から強制発話
- POST `/:id/greeting` 挨拶メッセージ更新
- POST `/:id/question` 端末→サーバ（質問送信、Difyで応答）
- POST `/:id/teacher-ready` 先生モード受け入れ可否の通知 `{ ready: boolean, reason?: string }`
- POST `/:id/complete-reading` 1行の表示/読み上げ完了通知

## 4. SSE 連携（端末側）

### 4.1 接続
- GET `/api/sse/:terminalId`
  - クエリ `device=1` または `role=device` を付与した接続は「コントローラ」として扱われます（先生モードの必須要件）。
  - 接続直後に以下のメッセージが送られます。
    ```json
    { "type": "connected", "timestamp": "...", "clientId": "abc123" }
    ```

### 4.2 Ping（推奨）
- POST `/api/sse/:terminalId/ping` `{ clientId }`
  - 推奨間隔: 30秒程度
  - サーバは `clientId` ごとに `lastPingTime` を更新し、120秒（`PING_TIMEOUT`）無通信で切断とみなします。

### 4.3 メッセージ形式
`type` は次のいずれか: `connected | message | motion | expression | teacher`

共通ペイロード:
```json
{
  "type": "teacher",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "message": "表示用テキスト(任意)",
  "content": "メディアURLや制御コードなど(任意)"
}
```

先生モードでは主に `teacher` を使用:
- テキスト行: `message` に本文
- 画像/動画: `content` にURL、`message` は空
- 終了通知: `content: "end"`
- 準備確認: `content: "ready_check"`（後述のハンドシェイク）

## 5. 実行フロー（サーバ実装）

### 5.1 開始の前提（ハンドシェイク）
`POST /api/teacher/:scriptId/start` の直後にサーバは:
1) 端末の「コントローラ」SSE接続の有無を検査（未接続なら 400: 端末オフライン）
2) SSEで `content: "ready_check"` を送る
3) 端末は `POST /api/terminals/:id/teacher-ready` に `{ ready: boolean, reason? }` を返す
4) サーバは最大10秒 `waitForTeacherModeReadiness` で待機し、`ready` が `true` の場合にのみ開始

### 5.2 1行の処理
- テキスト行: `sendSSEMessage(..., type='teacher')` を送信 → `complete-reading` を待つ（最大60秒）
- `[image:url]` / `[video:url]`: `content` にURLを入れて `teacher` 送信 → `complete-reading` 待機
- `[n]`: `n` 秒待機（1〜60）
- `[質問]`: 質問処理へ遷移（下記）

待機は `terminal.readingCompleted` をポーリングし、端末の完了通知で次行へ進みます。タイムアウト（60秒）時も自動で次行へ。

### 5.3 質問モード
1) サーバは `"質問はありますか？ [質問]"` を `teacher` で送信
2) 端末は質問入力を受け取り、`POST /api/terminals/:id/question` に `{ question, conversation_id? }`
3) サーバは Dify へ転送し、応答テキストがあれば `teacher` または `message` としてSSE送信
4) 応答テキストが空（[END]相当）ならサーバは内部的に終了マーカーとして扱い、次の行へ
5) 60秒タイムアウトでも次の行へ進む

### 5.4 終了
- スクリプト末尾に到達、または停止要求で `content: "end"` を送信し、実行状態をクリア。
- コントローラSSEが切断、または端末がOFFLINEに遷移した場合も自動停止。

## 6. 端末実装ガイド

### 6.1 先生モード UI
- `teacher` メッセージ受信時:
  - `content === 'ready_check'`: ユーザーの占有状況等を確認し、`teacher-ready` へ `ready: true/false` を返す
  - `content === 'end'`: 先生モードUIを終了
  - `content` がURL: メディア表示 → 表示/読み上げ完了で `complete-reading`
  - `message` がテキスト: 表示 → 完了で `complete-reading`

### 6.2 完了通知
```http
POST /api/terminals/:id/complete-reading
Authorization: Bearer <token>
```

### 6.3 質問送信
```http
POST /api/terminals/:id/question
Content-Type: application/json
Authorization: Bearer <token>

{
  "question": "〜？",
  "conversation_id": "(任意)"
}
```

### 6.4 先生モード受け入れ可否
```http
POST /api/terminals/:id/teacher-ready
Content-Type: application/json
Authorization: Bearer <token>

{ "ready": true, "reason": "(任意)" }
```

### 6.5 SSE接続とPing
```http
GET  /api/sse/:terminalId?device=1
POST /api/sse/:terminalId/ping { clientId }
```
接続時に `connected` メッセージで `clientId` が通知されます。30秒間隔程度でPingしてください。

## 7. 管理画面（Admin UI）の動作

- スクリプト一覧や開始/停止は `src/components/teacher/ScriptList.tsx`。
- 開始/停止APIは `src/hooks/useTeacherScripts.ts` から呼び出し。
- 実行状況は `src/pages/TeacherPage.tsx` で `GET /api/teacher/runtime/:terminalId` を1秒間隔でポーリング表示。

実行中は画面上部に「行 x/y」のステータスバナーを表示し、停止/完了で自動的に一覧を更新します。

## 8. タイムアウトとフォールバック

- 読み上げ/表示完了待ち: 60秒（経過で自動的に次行へ）
- 質問モード待機: 60秒（経過で自動的に次行へ）
- 先生モード開始ハンドシェイク: 10秒（応答なしは拒否として扱う）

## 9. ログとトラブルシュート

- 先生モード系ログ: `teacher` ローテーションファイル（`logs/teacher-YYYY-MM-DD.log`）
- 会話ログ: `conversations`、端末イベント: `terminals`
- SSE監視: 接続/切断、タイムアウト、クリーンアップはサーバログに出力

HTTPログは肥大化抑制のため、静的/ヘルス/プリフライト/定期ポーリングは記録対象外（正常系）。異常系は `warn/error` を記録。

## 10. よくあるエラー

- 400: 端末がオフラインのため先生モードを開始できません
  - 対策: 端末を `/api/sse/:terminalId?device=1` で接続し、Pingを継続
- スクリプトフォーマットが無効
  - 対策: URL形式・待機秒数（1〜60）・記法の誤りを修正
- 実行が先に開始済み
  - 対策: 実行停止後に再開（同時開始ガードあり）

## 11. 実装参照

- サーバ
  - `server/controllers/teacherController.ts`
  - `server/services/teacherService.ts`
  - `server/services/sseService.ts`
  - `server/controllers/terminalController.ts`
  - `server/routes/teacher.ts`, `server/routes/terminals.ts`
- フロント
  - `src/hooks/useTeacherScripts.ts`
  - `src/pages/TeacherPage.tsx`
  - `src/components/teacher/*`