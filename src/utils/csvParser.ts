import { ActionFormData } from '../types/action';
import Papa from 'papaparse';
import { adminApi } from './api';

interface Terminal {
  id: string;
  name: string;
}

interface CSVRow {
  name: string;
  terminalName: string;
  type: string;
  keywords: string;
  condition?: string;
  description?: string;
  mediaName?: string;
  templateName?: string;
  userName?: string;
  webhookUrl?: string;
  webhookPort?: string;
  motionNumber?: string;
  expressionNumber?: string;
}

async function getRelatedData() {
  const [
    terminalsResponse,
    filesResponse,
    templatesResponse,
    usersResponse
  ] = await Promise.all([
    adminApi.get<Terminal[]>('/terminals'),
    adminApi.get('/files/server'),
    adminApi.get('/templates'),
    adminApi.get('/users')
  ]);

  return {
    terminals: terminalsResponse.data,
    files: filesResponse.data,
    templates: templatesResponse.data,
    users: usersResponse.data
  };
}

function validateRow(row: CSVRow, index: number) {
  if (!row.name) {
    throw new Error(`行 ${index + 1}: nameは必須です`);
  }
  if (!row.terminalName) {
    throw new Error(`行 ${index + 1}: terminalNameは必須です`);
  }
  if (!row.type) {
    throw new Error(`行 ${index + 1}: typeは必須です`);
  }
  if (!row.keywords) {
    throw new Error(`行 ${index + 1}: keywordsは必須です`);
  }
}

function processKeywords(keywords: string, index: number): string[] {
  const processed = keywords.split(',')
    .map(k => k.trim())
    .filter(Boolean);

  if (processed.length === 0) {
    throw new Error(`行 ${index + 1}: キーワードは1つ以上必要です`);
  }

  return processed;
}

function findRelatedId(name: string | undefined, items: any[], type: string, index: number) {
  if (!name) return undefined;
  
  const item = items.find(i => i.name === name);
  if (!item) {
    throw new Error(`行 ${index + 1}: ${type}「${name}」が見つかりません`);
  }
  
  return item.id;
}

function findUserId(displayName: string | undefined, users: any[], index: number) {
  if (!displayName) return undefined;
  const target = displayName.trim();
  const user = users.find((u: any) => {
    const lastFirst = `${u.lastName ?? ''} ${u.firstName ?? ''}`.trim();
    const firstLast = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
    return (
      lastFirst === target ||
      firstLast === target ||
      (u.username && u.username === target) ||
      (u.email && u.email === target)
    );
  });
  if (!user) {
    throw new Error(`行 ${index + 1}: ユーザー「${displayName}」が見つかりません`);
  }
  return user.id;
}

export async function parseActionsCSV(csvString: string): Promise<(ActionFormData & { keywords: string[] })[]> {
  try {
    console.log('Starting CSV parse');
    const relatedData = await getRelatedData();
    console.log('Related data fetched:', relatedData);

    return new Promise((resolve, reject) => {
      // Excel 由来の UTF-8 BOM 付きCSVに対応するため、先頭BOMを除去
      const normalized = csvString.charCodeAt(0) === 0xFEFF ? csvString.slice(1) : csvString;
      Papa.parse<CSVRow>(normalized, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          try {
            console.log('Raw CSV data:', results.data);

            const actions = results.data.map((row, index) => {
              validateRow(row, index);
              
              const keywords = processKeywords(row.keywords, index);
              const terminalId = findRelatedId(
                row.terminalName, 
                relatedData.terminals, 
                '端末',
                index
              );

              const action: ActionFormData & { keywords: string[] } = {
                name: row.name,
                terminalId: terminalId!,
                type: row.type as any,
                condition: (row.condition || 'OR') as 'AND' | 'OR',
                description: row.description || '',
                keywords,
              };

              // タイプ別の追加データ設定
              switch (row.type) {
                case 'MEDIA':
                  action.mediaId = findRelatedId(
                    row.mediaName,
                    relatedData.files,
                    'メディアファイル',
                    index
                  );
                  break;

                case 'CHATWORK':
                case 'EMAIL':
                  action.userId = findUserId(
                    row.userName,
                    relatedData.users,
                    index
                  );
                  action.templateId = findRelatedId(
                    row.templateName,
                    relatedData.templates,
                    'テンプレート',
                    index
                  );
                  break;

                case 'WEBHOOK':
                  action.webhookUrl = row.webhookUrl;
                  action.webhookPort = row.webhookPort || '8889';
                  break;

                case 'MOTION':
                  action.motionNumber = parseInt(row.motionNumber || '1');
                  break;

                case 'EXPRESSION':
                  action.expressionNumber = parseInt(row.expressionNumber || '1');
                  break;
              }

              console.log(`Processed action ${index + 1}:`, action);
              return action;
            });

            resolve(actions);
          } catch (error: any) {
            reject(new Error(error.message));
          }
        },
        error: (error) => {
          reject(new Error(`CSVの読み込みに失敗しました: ${error.message}`));
        }
      });
    });
  } catch (error: any) {
    throw new Error(`データの取得に失敗しました: ${error.message}`);
  }
}