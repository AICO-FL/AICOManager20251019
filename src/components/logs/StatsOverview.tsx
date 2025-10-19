import { MessageSquare, Users, Clock, TrendingUp } from 'lucide-react';

interface StatsOverviewProps {
  totalConversations: number;
  totalMessages: number;
  averagePerDay: number;
  peakHour: string;
}

export function StatsOverview({
  totalConversations,
  totalMessages,
  averagePerDay,
  peakHour,
}: StatsOverviewProps) {
  const stats = [
    {
      name: '総会話人数',
      value: totalConversations.toLocaleString(),
      icon: Users,
      color: 'bg-indigo-500',
    },
    {
      name: '総メッセージ数',
      value: totalMessages.toLocaleString(),
      icon: MessageSquare,
      color: 'bg-purple-500',
    },
    {
      name: '1日平均',
      value: averagePerDay.toFixed(1),
      icon: TrendingUp,
      color: 'bg-pink-500',
    },
    {
      name: 'ピーク時間',
      value: peakHour,
      icon: Clock,
      color: 'bg-amber-500',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <div
          key={stat.name}
          className="relative bg-white pt-5 px-4 pb-12 sm:pt-6 sm:px-6 shadow rounded-lg overflow-hidden"
        >
          <dt>
            <div className={`absolute ${stat.color} rounded-md p-3`}>
              <stat.icon className="h-6 w-6 text-white" aria-hidden="true" />
            </div>
            <p className="ml-16 text-sm font-medium text-gray-500 truncate">{stat.name}</p>
          </dt>
          <dd className="ml-16 pb-6 flex items-baseline sm:pb-7">
            <p className="text-2xl font-semibold text-gray-900">{stat.value}</p>
          </dd>
        </div>
      ))}
    </div>
  );
}

