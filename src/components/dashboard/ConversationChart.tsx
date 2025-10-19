import { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { useConversationStats } from '../../hooks/useConversationStats';
import { useHourlyStats } from '../../hooks/useHourlyStats';

interface ConversationChartProps {
  selectedAico: string;
}

type ChartTab = 'today' | 'week' | 'month';

export function ConversationChart({ selectedAico }: ConversationChartProps) {
  const [activeTab, setActiveTab] = useState<ChartTab>('today');
  
  const { weeklyStats, monthlyStats } = useConversationStats(selectedAico);
  const { data: hourlyStats = [] } = useHourlyStats(selectedAico);

  const getChartData = () => {
    switch (activeTab) {
      case 'today':
        return Array.isArray(hourlyStats) ? hourlyStats : [];
      case 'week':
        return Array.isArray(weeklyStats) ? weeklyStats : [];
      case 'month':
        return Array.isArray(monthlyStats) ? monthlyStats : [];
      default:
        return [];
    }
  };

  const getChartTitle = () => {
    switch (activeTab) {
      case 'today':
        return '今日の会話数（時間別）';
      case 'week':
        return '今週の会話数';
      case 'month':
        return '今月の会話数';
      default:
        return '';
    }
  };

  const tabs = [
    { id: 'today' as ChartTab, label: '今日' },
    { id: 'week' as ChartTab, label: '今週' },
    { id: 'month' as ChartTab, label: '今月' },
  ];

  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-medium text-gray-900">{getChartTitle()}</h2>
        <div className="flex space-x-1 bg-gray-100 rounded-lg p-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === tab.id
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          {activeTab === 'today' ? (
            <BarChart data={getChartData()}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey={activeTab === 'today' ? 'hour' : 'date'} 
                tick={{ fontSize: 12 }}
              />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip 
                contentStyle={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px'
                }}
                animationDuration={300}
              />
              <Bar 
                dataKey="count" 
                fill="#4f46e5" 
                radius={[4, 4, 0, 0]}
                animationDuration={1000}
                animationBegin={0}
              />
            </BarChart>
          ) : (
            <LineChart data={getChartData()}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="date" 
                tick={{ fontSize: 12 }}
              />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip 
                contentStyle={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px'
                }}
                animationDuration={300}
              />
              <Line 
                type="monotone" 
                dataKey="count" 
                stroke="#4f46e5" 
                strokeWidth={3}
                dot={{ fill: '#4f46e5', strokeWidth: 2, r: 6 }}
                activeDot={{ r: 8, stroke: '#4f46e5', strokeWidth: 2 }}
                animationDuration={1500}
                animationBegin={0}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}