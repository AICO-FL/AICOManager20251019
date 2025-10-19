import { useState } from 'react';
import { Users, MessageSquare, Activity } from 'lucide-react';
import { useTerminals } from '@/hooks/useTerminals';
import { useConversationStats } from '@/hooks/useConversationStats';
import { useServerStatus } from '../hooks/useServerStatus';
import { ServerStatusCard } from '../components/dashboard/ServerStatusCard';
import { SystemStatusCard } from '../components/dashboard/SystemStatusCard';
import { ConversationChart } from '../components/dashboard/ConversationChart';

export function DashboardPage() {
  const { data: terminals = [], isLoading, error } = useTerminals();
  const [selectedAico, setSelectedAico] = useState('');
  const { dailyStats, weeklyStats, monthlyStats } = useConversationStats(selectedAico);
  const { servers, systemStatus, isLoading: serverLoading } = useServerStatus();

  // Calculate real-time statistics for selected terminal or all terminals
  const filteredTerminals = selectedAico 
    ? terminals.filter(t => t.id === selectedAico)
    : terminals;

  const activeTerminals = filteredTerminals.filter(t => t.status === 'ONLINE').length;
  const totalConversations = filteredTerminals.reduce((sum, t) => sum + (t.todayConversations || 0), 0);

  const stats = [
    {
      name: '本日の会話数',
      value: dailyStats.count,
      icon: MessageSquare, 
      change: dailyStats.count > 0 ? '+' + dailyStats.count : '0',
      changeType: 'positive' as const
    },
    {
      name: 'アクティブ端末',
      value: activeTerminals,
      icon: Activity,
      change: `${((activeTerminals / (filteredTerminals.length || 1)) * 100).toFixed(1)}%`,
      changeType: 'positive' as const
    },
    {
      name: '総端末数',
      value: filteredTerminals.length,
      icon: Users,
      change: filteredTerminals.length > 0 ? '+' + filteredTerminals.length : '0',
      changeType: 'positive' as const
    },
  ];

  if (error) {
    return (
      <div className="bg-red-50 p-4 rounded-md">
        <p className="text-red-700">エラーが発生しました: {error.message}</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Server Status Cards */}
      <ServerStatusCard servers={servers} />
      
      {/* System Status */}
      <SystemStatusCard systemStatus={systemStatus} />

      {terminals.length > 0 && (
        <div>
          <label htmlFor="aico" className="block text-sm font-medium text-gray-700">
            AICO端末を選択
          </label>
          <select
            id="aico"
            value={selectedAico}
            onChange={(e) => setSelectedAico(e.target.value)}
            className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
          >
            <option value="">すべての端末</option>
            {terminals.map((terminal) => (
              <option key={terminal.id} value={terminal.id}>
                {terminal.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 mb-8">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.name}
              className="relative bg-white pt-5 px-4 pb-12 sm:pt-6 sm:px-6 shadow rounded-lg overflow-hidden"
            >
              <dt>
                <div className="absolute bg-indigo-500 rounded-md p-3">
                  <Icon className="h-6 w-6 text-white" />
                </div>
                <p className="ml-16 text-sm font-medium text-gray-500 truncate">
                  {stat.name}
                </p>
              </dt>
              <dd className="ml-16 pb-6 flex items-baseline sm:pb-7">
                <p className="text-2xl font-semibold text-gray-900">{stat.value}</p>
                <p
                  className={`ml-2 flex items-baseline text-sm font-semibold
                    ${stat.changeType === 'positive' ? 'text-green-600' : 'text-red-600'}`}
                >
                  {stat.change}
                </p>
              </dd>
            </div>
          );
        })}
      </div>

      {/* Conversation Chart with Tabs */}
      <ConversationChart selectedAico={selectedAico} />

      {terminals.length === 0 && (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <Activity className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">端末がありません</h3>
          <p className="mt-1 text-sm text-gray-500">
            最初のAICO端末を追加してください
          </p>
        </div>
      )}
    </div>
  );
}