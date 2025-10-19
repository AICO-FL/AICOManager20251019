import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../utils/api';
import { ServerStatus, SystemStatus } from '../types/server';
import { useTerminals } from './useTerminals';

// サーバステータスはバックエンドに委譲して取得（CORS回避とリダイレクト対応）
async function fetchServerStatusFromBackend(): Promise<ServerStatus[]> {
  const { data } = await adminApi.get<ServerStatus[]>('/system/server-status');
  return Array.isArray(data) ? data : [];
}

export function useServerStatus() {
  const { data: terminals = [] } = useTerminals();

  const { data: servers = [], isLoading, error } = useQuery({
    queryKey: ['server-status'],
    queryFn: async () => {
      const result = await fetchServerStatusFromBackend();
      // Incident logging via backend can be added; on frontend we avoid logging.
      return result;
    },
    refetchInterval: 60000, // 1分ごとに更新（OpenAI APIの負荷を考慮）
    retry: 2,
    retryDelay: 5000,
    staleTime: 30000,
  });

  const getSystemStatus = (): SystemStatus => {
    // Ensure servers is always an array
    const serverArray = Array.isArray(servers) ? servers : [];
    const gptServer = serverArray.find(s => s.id === 'gpt');
    const difyServer = serverArray.find(s => s.id === 'dify');
    const ttsServer = serverArray.find(s => s.id === 'tts');
    
    // Ensure terminals is always an array
    const terminalArray = Array.isArray(terminals) ? terminals : [];
    const offlineTerminals = terminalArray.filter(t => t.status === 'OFFLINE');

    // GPTサーバがダウン中
    if (gptServer?.status === 'offline') {
      return {
        type: 'critical_external',
        message: '当社管轄外のシステム（LLM）にて障害が発生中です。\n復旧までお待ちください。',
        icon: '×',
        color: 'red'
      };
    }

    // Difyまたは音声合成サーバがダウン中
    if (difyServer?.status === 'offline' || ttsServer?.status === 'offline') {
      return {
        type: 'critical_internal',
        message: 'システムに致命的な障害が発生中です。\n復旧作業に取り掛かっています。復旧までお待ちください。',
        icon: '×',
        color: 'red'
      };
    }

    // 一部のAICO端末がオフライン
    if (offlineTerminals.length > 0) {
      return {
        type: 'warning',
        message: 'AICO端末でオフライン状態の端末があります',
        icon: '▲',
        color: 'yellow'
      };
    }

    // すべて正常
    return {
      type: 'normal',
      message: '障害は発生していません',
      icon: '●',
      color: 'green'
    };
  };

  return {
    servers: Array.isArray(servers) ? servers : [],
    systemStatus: getSystemStatus(),
    isLoading,
    error,
  };
}