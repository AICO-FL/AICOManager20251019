# SSE (Server-Sent Events) と先生モード実装仕様書

## 1. SSE 実装概要

### 1.1 基本アーキテクチャ
- サーバー: Express.js + TypeScript
- クライアント: EventSource API
- 通信プロトコル: HTTP/1.1 (チャンク転送)
- コネクション管理: 端末IDごとのクライアントマップ

### 1.2 SSEサービス構成
```typescript
interface SSEClient {
  id: string;          // クライアントID
  response: Response;  // レスポンスオブジェクト
  lastPingTime: number; // 最終Ping時刻
}

interface SSEMessage {
  type: 'connected' | 'message' | 'motion' | 'expression' | 'teacher';
  timestamp: string;
  message?: string;
  motionNumber?: number;
  expressionNumber?: number;
  content?: string;
  clientId?: string;
}
```

### 1.3 メッセージフロー
1. クライアント接続時:
   - `/api/sse/:terminalId` エンドポイントに接続
   - クライアントIDを生成し、端末ごとのマップに保存
   - 接続確認メッセージを送信

2. メッセージ送信時:
   - JSON形式でメッセージをシリアライズ
   - チャンク転送でクライアントに送信
   - 送信失敗時は自動的にクライアントを切断

3. 切断検知:
   - 45秒以上Pingがない場合はタイムアウト
   - クライアント切断時は自動的にマップから削除

### 1.4 エラーハンドリング
- 再接続ロジック: 最大3回まで、5秒間隔
- タイムアウト検知: 45秒
- クライアント監視: 15秒間隔でチェック

## 2. 先生モード実装仕様

### 2.1 基本概念
先生モードは、事前に定義されたスクリプトに基づいて、AICOと生徒の対話を制御するモード。
テキスト、画像、動画の表示、質問応答などを順序立てて実行可能。

### 2.2 スクリプト構文
```
# 基本構文
通常のテキスト    - そのまま発話
[数字]           - 待機秒数（例: [5]）
[image:URL]      - 画像表示
[video:URL]      - 動画表示
[質問]           - 質問受付モード開始
```

### 2.3 状態管理
```typescript
interface TeacherScript {
  id: string;
  name: string;
  content: string;
  terminalId: string;
  terminal: {
    id: string;
    name: string;
    aicoId: string;
  };
}

// 質問状態管理
const questionStateMap = Map<string, {
  resolve: () => void;
  timeout: NodeJS.Timeout;
  isEndMarkerReceived: boolean;
}>;
```

### 2.4 タイムアウト設定
- 質問応答タイムアウト: 60秒
- 読み上げ完了タイムアウト: 60秒

### 2.5 実行フロー

1. スクリプト開始:
   ```typescript
   async function processTeacherScript(script: Script) {
     const lines = script.content.split('\n');
     for (const line of lines) {
       // 各行を順次処理
     }
   }
   ```

2. 行処理:
   - テキスト行: SSEでメッセージ送信
   - 制御文字行: 対応する処理を実行
   - 質問行: 質問モードを開始

3. 質問処理:
   ```typescript
   async function handleQuestion(terminalId: string) {
     return new Promise<void>((resolve) => {
       // 60秒のタイムアウトを設定
       // 質問状態をマップに保存
       // [END]マーカーを待機
     });
   }
   ```

4. 読み上げ完了待機:
   ```typescript
   async function waitForReadingCompletion(terminalId: string) {
     return new Promise<void>((resolve) => {
       // 60秒のタイムアウトを設定
       // 完了フラグをポーリング
     });
   }
   ```

### 2.6 Dify API連携
1. 質問受信時:
   - 質問をDify APIに送信
   - ストリーミングレスポンスを処理
   - [END]マーカー検出時に次の行に進む

2. レスポンス処理:
   ```typescript
   if (containsEndMarker(text)) {
     endMarkerDetected = true;
     isMessageComplete = true;
     break;
   }
   ```

## 3. セキュリティ考慮事項

### 3.1 認証
- JWT認証必須
- トークン有効期限: 24時間
- 無効なトークンは自動的に切断

### 3.2 CORS設定
```typescript
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};
```

### 3.3 レート制限
- Ping間隔: 30秒
- 再接続試行: 最大3回
- タイムアウト: 45秒

## 4. エラーハンドリング

### 4.1 接続エラー
- 自動再接続
- エラーログ記録
- クライアント通知

### 4.2 メッセージエラー
- パース失敗時のエラー処理
- 無効なメッセージ型の検出
- タイムアウト処理

### 4.3 スクリプトエラー
- 構文検証
- タイムアウト処理
- リソース未検出時の処理

## 5. パフォーマンス最適化

### 5.1 メモリ管理
- 切断クライアントの自動クリーンアップ
- 定期的なリソース解放
- メモリリーク防止

### 5.2 接続管理
- 最大接続数制限
- コネクションプール
- キープアライブ制御

### 5.3 メッセージ最適化
- バッファリング
- 圧縮
- チャンクサイズ最適化