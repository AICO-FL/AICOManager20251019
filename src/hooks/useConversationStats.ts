import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../utils/api';
import { format, subDays, startOfWeek, startOfMonth, eachDayOfInterval } from 'date-fns';
import { ja } from 'date-fns/locale';

interface ConversationStat {
  date: string;
  count: number;
}

export function useConversationStats(selectedTerminalId?: string) {
  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations', selectedTerminalId],
    queryFn: async () => {
      const params: any = {
        startDate: startOfMonth(new Date()).toISOString(),
        endDate: new Date().toISOString(),
      };

      if (selectedTerminalId) {
        params.terminalId = selectedTerminalId;
      }

      const response = await adminApi.get('/conversations', { params });
      const data = response.data;
      return Array.isArray(data) ? data : [];
    },
    staleTime: 300000, // 5分
  });

  // 日次データ（今日）
  const today = new Date();
  const dailyStats = {
    count: conversations.filter(c => 
      format(new Date(c.createdAt), 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd')
    ).length,
  };

  // 週次データの生成
  const weekStart = startOfWeek(new Date(), { locale: ja });
  const weekDays = eachDayOfInterval({
    start: weekStart,
    end: new Date(),
  });

  const weeklyStats = weekDays.map(day => ({
    date: format(day, 'M/d (E)', { locale: ja }),
    count: conversations.filter(c => 
      format(new Date(c.createdAt), 'yyyy-MM-dd') === format(day, 'yyyy-MM-dd')
    ).length,
  }));

  // 月次データの生成
  const monthStart = startOfMonth(new Date());
  const monthDays = eachDayOfInterval({
    start: monthStart,
    end: new Date(),
  });

  const monthlyStats = monthDays.map(day => ({
    date: format(day, 'M/d', { locale: ja }),
    count: conversations.filter(c => 
      format(new Date(c.createdAt), 'yyyy-MM-dd') === format(day, 'yyyy-MM-dd')
    ).length,
  }));

  return {
    dailyStats,
    weeklyStats,
    monthlyStats,
  };
}