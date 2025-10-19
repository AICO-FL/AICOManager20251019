# PostgreSQL Windows インストールガイド

## 1. ダウンロードとインストール

1. PostgreSQL インストーラーのダウンロード
   - [PostgreSQL公式サイト](https://www.postgresql.org/download/windows/)にアクセス
   - Windows用インストーラーをダウンロード（最新の安定版を推奨）

2. インストーラーの実行
   - ダウンロードしたインストーラーを管理者として実行
   - 以下のコンポーネントを選択:
     - PostgreSQL Server
     - pgAdmin 4
     - Command Line Tools
     - Stack Builder

3. 設定項目
   - インストール先: `C:\Program Files\PostgreSQL\[version]`
   - データディレクトリ: `C:\Program Files\PostgreSQL\[version]\data`
   - ポート番号: `5432` (デフォルト)
   - ロケール: `Japanese, Japan`
   - superuserパスワード: 任意の安全なパスワードを設定

## 2. 環境変数の設定

1. システム環境変数の追加
   - Windowsキー + R で「実行」を開く
   - `sysdm.cpl` を入力して「システムのプロパティ」を開く
   - 「詳細設定」タブ →「環境変数」をクリック
   - システム環境変数のPATHに以下を追加:
     ```
     C:\Program Files\PostgreSQL\[version]\bin
     ```

## 3. データベースの初期設定

1. PostgreSQLサービスの確認
   - Windowsキー + R で「実行」を開く
   - `services.msc` を入力
   - 「PostgreSQL」サービスが「実行中」になっていることを確認

2. psqlでの接続確認
   ```cmd
   psql -U postgres
   ```
   - インストール時に設定したsuperuserパスワードを入力

3. データベース作成
   ```sql
   CREATE DATABASE aico_management;
   ```

4. ユーザー作成とアクセス権限の設定
   ```sql
   CREATE USER myuser WITH PASSWORD 'mypassword';
   GRANT ALL PRIVILEGES ON DATABASE aico_management TO myuser;
   ```

## 4. pgAdmin 4の設定

1. pgAdmin 4の起動
   - スタートメニューからpgAdmin 4を起動

2. サーバー接続の設定
   - 左側のブラウザペインで「Servers」を右クリック
   - 「Create」→「Server」を選択
   - 以下の情報を入力:
     - Name: 任意のサーバー名
     - Host: localhost
     - Port: 5432
     - Maintenance database: postgres
     - Username: postgres
     - Password: インストール時に設定したパスワード

## 5. トラブルシューティング

### サービスが起動しない場合
1. Windowsサービスマネージャーで確認
   ```cmd
   net start postgresql
   ```

### 接続エラーの場合
1. pg_hba.confの確認
   - ファイルの場所: `C:\Program Files\PostgreSQL\[version]\data\pg_hba.conf`
   - 以下の行が存在することを確認:
     ```
     host    all             all             127.0.0.1/32            scram-sha-256
     ```

### ポートの競合がある場合
1. 使用中のポートの確認
   ```cmd
   netstat -ano | findstr 5432
   ```

2. 必要に応じてポート番号の変更
   - postgresql.confを編集:
     ```
     port = 5433  # 別のポート番号に変更
     ```