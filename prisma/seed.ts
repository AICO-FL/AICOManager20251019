import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  try {
    console.log('Starting database initialization...');

    // システム管理者が存在するか確認
    console.log('Checking for existing admin user...');
    const existingAdmin = await prisma.systemUser.findFirst({
      where: { username: 'admin' }
    });

    // システム管理者が存在しない場合のみ作成
    let admin;
    if (!existingAdmin) {
      console.log('Creating admin user...');
      const hashedPassword = await bcrypt.hash('admin123', 10);
      admin = await prisma.systemUser.create({
        data: {
          username: 'admin',
          password: hashedPassword,
          email: 'admin@example.com',
        },
      });
      console.log('Admin user created:', admin.username);
    } else {
      admin = existingAdmin;
      console.log('Using existing admin user:', admin.username);
    }

    // テストユーザーが存在するか確認
    console.log('Checking for existing test user...');
    const existingUser = await prisma.user.findFirst({
      where: { username: 'test' }
    });

    // テストユーザーが存在しない場合のみ作成
    let user;
    if (!existingUser) {
      console.log('Creating test user...');
      user = await prisma.user.create({
        data: {
          username: 'test',
          password: await bcrypt.hash('test123', 10),
          firstName: 'Test',
          lastName: 'User',
          email: 'test@example.com',
          chatworkId: 'test123',
        },
      });
      console.log('Test user created:', user.username);
    } else {
      user = existingUser;
      console.log('Using existing test user:', user.username);
    }

    // テスト端末が存在するか確認
    console.log('Checking for existing test terminal...');
    const existingTerminal = await prisma.terminal.findFirst({
      where: { aicoId: 'aico001' }
    });

    // テスト端末が存在しない場合のみ作成
    let terminal;
    if (!existingTerminal) {
      console.log('Creating test terminal...');
      terminal = await prisma.terminal.create({
        data: {
          aicoId: 'aico001',
          name: 'テスト端末1',
          status: 'OFFLINE',
          greeting: 'こんにちは！何かお手伝いできることはありますか？',
          offlineCount: 0,
          downtimeMinutes: 0,
          lastPolling: new Date(),
        },
      });
      console.log('Test terminal created:', terminal.aicoId);
    } else {
      terminal = existingTerminal;
      console.log('Using existing test terminal:', terminal.aicoId);
    }

    // テストテンプレートが存在するか確認
    console.log('Checking for existing test template...');
    const existingTemplate = await prisma.template.findFirst({
      where: { name: '問い合わせ通知' }
    });

    // テストテンプレートが存在しない場合のみ作成
    let template;
    if (!existingTemplate) {
      console.log('Creating test template...');
      template = await prisma.template.create({
        data: {
          name: '問い合わせ通知',
          content: '[info][title]新規問い合わせ[/title]端末「{terminal}」で以下の問い合わせがありました。\n\n＜前回の会話＞\n{prevmessage}\n\n＜今回の会話＞\n{message}\n\n日時：{datetime}[/info]',
        },
      });
      console.log('Test template created:', template.name);
    } else {
      template = existingTemplate;
      console.log('Using existing test template:', template.name);
    }

    // テストアクションが存在するか確認
    console.log('Checking for existing test actions...');
    const existingActions = await prisma.action.findMany({
      where: { terminalId: terminal.id }
    });

    // テストアクションが存在しない場合のみ作成
    if (existingActions.length === 0) {
      console.log('Creating test actions...');
      const actions = await Promise.all([
        // 問い合わせ対応アクション
        prisma.action.create({
          data: {
            name: '問い合わせ対応',
            terminalId: terminal.id,
            description: '問い合わせキーワードを検知してChatworkに通知',
            keywords: '問い合わせ,相談,連絡',
            condition: 'OR',
            type: 'CHATWORK',
            templateId: template.id,
            userId: user.id,
          },
        }),
        // モーション制御アクション
        prisma.action.create({
          data: {
            name: 'お辞儀モーション',
            terminalId: terminal.id,
            description: '挨拶時のお辞儀モーション',
            keywords: 'こんにちは,おはよう,こんばんは',
            condition: 'OR',
            type: 'MOTION',
            motionNumber: 1,
          },
        }),
        // 表情制御アクション
        prisma.action.create({
          data: {
            name: '笑顔表情',
            terminalId: terminal.id,
            description: '感謝の言葉に笑顔で応答',
            keywords: 'ありがとう,感謝,thanks',
            condition: 'OR',
            type: 'EXPRESSION',
            expressionNumber: 1,
          },
        }),
      ]);

      console.log('Test actions created:', actions.length);
    } else {
      console.log('Using existing test actions:', existingActions.length);
    }

    // テストスクリプトが存在するか確認
    console.log('Checking for existing test teacher script...');
    const existingScript = await prisma.teacherScript.findFirst({
      where: { name: 'テストレッスン' }
    });

    // テストスクリプトが存在しない場合のみ作成
    if (!existingScript) {
      console.log('Creating test teacher script...');
      const script = await prisma.teacherScript.create({
        data: {
          name: 'テストレッスン',
          content: 'こんにちは、今日は英語の勉強をしましょう。\n[5]\n[image:https://images.pexels.com/photos/256541/pexels-photo-256541.jpeg]\n[10]\nこの画像について、どう思いますか？\n[質問]\nそうですね。では次に進みましょう。\n[5]\n[video:https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_1mb.mp4]\n[30]\nビデオの内容はいかがでしたか？\n[質問]\nよく理解できていますね。今日のレッスンはここまでです。\nお疲れ様でした。',
          terminalId: terminal.id,
        },
      });
      console.log('Test teacher script created:', script.name);
    } else {
      console.log('Using existing test teacher script:', existingScript.name);
    }

    // 既存のテスト端末を取得（プリンター接続用）
    console.log('Getting existing terminals for printer association...');
    const terminals = await prisma.terminal.findMany({
      orderBy: { name: 'asc' }
    });

    if (terminals.length === 0) {
      console.log('No terminals found. Skipping printer creation.');
    } else {
      // テストプリンターが存在するか確認
      console.log('Checking for existing test printers...');
      const existingPrinters = await prisma.printer.findMany();

      if (existingPrinters.length === 0) {
        console.log('Creating test printers for existing terminals...');
        const printers = [];

        // 最初の端末にA4とレシートプリンターを追加
        if (terminals.length > 0) {
          const terminal = terminals[0];
          printers.push(
            await prisma.printer.create({
              data: {
                name: `${terminal.name}_A4プリンター`,
                terminalId: terminal.id,
                type: 'A4',
                status: 'ONLINE',
                ipAddress: '192.168.1.10',
                model: 'Canon PIXMA G3000',
                queueCount: 0,
                lastUsedAt: new Date(Date.now() - 1000 * 60 * 30), // 30分前
                lastOnlineAt: new Date(),
              }
            }),
            await prisma.printer.create({
              data: {
                name: `${terminal.name}_レシートプリンター`,
                terminalId: terminal.id,
                type: 'RECEIPT',
                status: 'ONLINE',
                ipAddress: '192.168.1.11',
                model: 'Epson TM-T20',
                queueCount: 0,
                lastUsedAt: new Date(Date.now() - 1000 * 60 * 5), // 5分前
                lastOnlineAt: new Date(),
              }
            })
          );
        }

        console.log('Test printers created:', printers.length);
      } else {
        console.log('Using existing test printers:', existingPrinters.length);
      }
    }

    // システム設定（サーバURL）の初期値を設定/更新
    console.log('Upserting initial system server URLs...');
    await prisma.systemSetting.upsert({
      where: { key: 'gpt_server_url' },
      update: { value: 'https://status.openai.com/api/v2/summary.json' },
      create: {
        key: 'gpt_server_url',
        value: 'https://status.openai.com/api/v2/summary.json',
        description: 'GPT server status API endpoint'
      }
    });
    await prisma.systemSetting.upsert({
      where: { key: 'dify_server_url' },
      update: { value: 'http://aicomanage.f5.si/' },
      create: {
        key: 'dify_server_url',
        value: 'http://aicomanage.f5.si/',
        description: 'Dify AI processing server URL'
      }
    });
    await prisma.systemSetting.upsert({
      where: { key: 'tts_server_url' },
      update: { value: 'http://aicomanage.f5.si:5001/status' },
      create: {
        key: 'tts_server_url',
        value: 'http://aicomanage.f5.si:5001/status',
        description: 'Text-to-speech server status endpoint'
      }
    });

    console.log('Database initialization completed successfully!');
  } catch (error) {
    console.error('Error during database initialization:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .catch((e) => {
    console.error('Seed script error:', e);
    process.exit(1);
  });