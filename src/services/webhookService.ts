interface WebhookPayload {
  deviceName: string;
  receivedAt: string;
}

export async function sendWebhook(ipAddress: string, port: string, deviceName: string): Promise<void> {
  // バリデーション
  if (!ipAddress || !port || !deviceName) {
    throw new Error('必須パラメータが不足しています（IPアドレス、ポート番号、端末名）');
  }

  try {
    // 送信データの組み立て
    const payload: WebhookPayload = {
      deviceName,
      receivedAt: new Date().toISOString()
    };

    // HTTPリクエストの送信
    const url = `http://${ipAddress}:${port}/webhook/`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    // レスポンスの処理
    if (!response.ok) {
      throw new Error(`Webhook送信に失敗しました: ${response.status} ${response.statusText}`);
    }
  } catch (error) {
    if (error instanceof TypeError) {
      // ネットワークエラー
      throw new Error(`ネットワークエラー: サーバーに接続できません (${error.message})`);
    }
    throw error;
  }
}