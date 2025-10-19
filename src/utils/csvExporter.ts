import Papa from 'papaparse';
import { Action } from '../types/action';

interface CSVRow {
  name: string;
  terminalName: string;
  type: string;
  keywords: string;
  condition: string;
  description: string;
  mediaName?: string;
  templateName?: string;
  userName?: string;
  webhookUrl?: string;
  webhookPort?: string;
  motionNumber?: string;
  expressionNumber?: string;
}

export function exportActionsToCSV(actions: Action[]): string {
  const csvData = actions.map(action => {
    const row: CSVRow = {
      name: action.name,
      terminalName: action.terminal.name,
      type: action.type,
      keywords: action.keywords.join(','),
      condition: action.condition,
      description: action.description || '',
    };

    // タイプ別のデータ追加
    switch (action.type) {
      case 'MEDIA':
        row.mediaName = action.mediaFile?.name;
        break;

      case 'CHATWORK':
      case 'EMAIL':
        row.userName = action.user ? `${action.user.lastName} ${action.user.firstName}` : undefined;
        row.templateName = action.template?.name;
        break;

      case 'WEBHOOK':
        row.webhookUrl = action.webhookUrl;
        row.webhookPort = action.webhookPort;
        break;

      case 'MOTION':
        row.motionNumber = action.motionNumber?.toString();
        break;

      case 'EXPRESSION':
        row.expressionNumber = action.expressionNumber?.toString();
        break;
    }

    return row;
  });

  return Papa.unparse(csvData);
}