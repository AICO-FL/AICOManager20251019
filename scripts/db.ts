import 'dotenv/config';
import { Client } from 'pg';
import { spawnSync } from 'child_process';

function run(cmd: string, args: string[]) {
  const result = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} failed with code ${result.status}`);
  }
}

async function ensureDatabase(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL が未設定です。ルートの .env に DATABASE_URL を設定してください。');
  }

  const url = new URL(databaseUrl);
  const targetDbName = url.pathname.replace(/^\//, '');
  if (!targetDbName) {
    throw new Error('DATABASE_URL にデータベース名が含まれていません。例: postgresql://user:pass@localhost:5432/aico_management');
  }

  // 既存チェックのため postgres DB に接続
  const adminUrl = new URL(databaseUrl);
  adminUrl.pathname = '/postgres';

  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const existsRes = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [targetDbName]);
    const exists = existsRes.rowCount && existsRes.rowCount > 0;
    if (!exists) {
      console.log(`Database "${targetDbName}" が存在しません。作成します...`);
      // 識別子はダブルクオートでエスケープ
      await client.query(`CREATE DATABASE "${targetDbName}" ENCODING 'UTF8'`);
      console.log(`Database "${targetDbName}" を作成しました。`);
    } else {
      console.log(`Database "${targetDbName}" は既に存在します。`);
    }
  } finally {
    await client.end();
  }
}

async function main() {
  try {
    console.log('== DB セットアップ開始 ==');
    await ensureDatabase();

    console.log('\n== Prisma migrate deploy ==');
    run('npx', ['prisma', 'migrate', 'deploy']);

    console.log('\n== Prisma generate ==');
    run('npx', ['prisma', 'generate']);

    console.log('\n== Prisma db seed ==');
    run('npx', ['prisma', 'db', 'seed']);

    console.log('\n== 完了しました ==');
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

main();


