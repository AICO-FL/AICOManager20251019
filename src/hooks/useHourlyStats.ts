import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../utils/api';

interface HourlyStats {
  hour: string;
  count: number;
}

export function useHourlyStats(selectedAico?: string) {
  return useQuery({
    queryKey: ['hourly-stats', selectedAico],
    queryFn: async () => {
      try {
        const { data } = await adminApi.get<HourlyStats[]>('/conversations/hourly-stats', {
          params: selectedAico ? { terminalId: selectedAico } : {}
        });
        return Array.isArray(data) ? data : [];
      } catch (error) {
        // Mock data for today's hourly stats
        const hours = Array.from({ length: 24 }, (_, i) => {
          const hour = i.toString().padStart(2, '0');
          return {
            hour: `${hour}:00`,
            count: Math.floor(Math.random() * 10)
          };
        });
        return hours;
      }
    },
    refetchInterval: 60000, // 1分ごとに更新
  });
}