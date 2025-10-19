import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../utils/api';

interface DistributionData {
  name: string;
  value: number;
}

interface HourlyData {
  hour: string;
  count: number;
}

interface WordFrequency {
  word: string;
  count: number;
}

interface ConversationAnalytics {
  overview: {
    totalConversations: number;
    totalMessages: number;
    averagePerDay: number;
    peakHour: string;
  };
  ageData: DistributionData[];
  genderData: DistributionData[];
  nationalityData: DistributionData[];
  frequentWords: WordFrequency[];
}

interface UseConversationAnalyticsParams {
  terminalId?: string;
  startDate: Date;
  endDate: Date;
}

export function useConversationAnalytics({
  terminalId,
  startDate,
  endDate,
}: UseConversationAnalyticsParams) {
  const { data: analytics, isLoading: isAnalyticsLoading } = useQuery<ConversationAnalytics>({
    queryKey: ['conversation-analytics', terminalId, startDate, endDate],
    queryFn: async () => {
      const { data } = await adminApi.get<ConversationAnalytics>('/conversations/stats', {
        params: {
          terminalId,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
      });
      return data;
    },
    refetchInterval: 60000, // 1分ごとに更新
  });

  const { data: hourlyData, isLoading: isHourlyLoading } = useQuery<HourlyData[]>({
    queryKey: ['hourly-stats', terminalId, startDate, endDate],
    queryFn: async () => {
      const { data } = await adminApi.get<HourlyData[]>('/conversations/hourly-stats', {
        params: {
          terminalId,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
      });
      return data;
    },
    refetchInterval: 60000, // 1分ごとに更新
  });

  return {
    analytics: analytics || {
      overview: {
        totalConversations: 0,
        totalMessages: 0,
        averagePerDay: 0,
        peakHour: '00:00',
      },
      ageData: [],
      genderData: [],
      nationalityData: [],
      frequentWords: [],
    },
    hourlyData: hourlyData || [],
    isLoading: isAnalyticsLoading || isHourlyLoading,
  };
}

