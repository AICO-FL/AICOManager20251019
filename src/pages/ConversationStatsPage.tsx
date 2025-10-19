import { useState } from 'react';
import { BarChart3, Tag } from 'lucide-react';
import { useConversationAnalytics } from '../hooks/useConversationAnalytics';
import { useTerminals } from '../hooks/useTerminals';
import { DateRangePicker } from '../components/logs/DateRangePicker';
import { TerminalSelect } from '../components/logs/TerminalSelect';
import { StatsOverview } from '../components/logs/StatsOverview';
import { ConversationStatsCharts } from '../components/logs/ConversationStatsCharts';
import { WordCloud } from '../components/logs/WordCloud';
import 'react-datepicker/dist/react-datepicker.css';

export function ConversationStatsPage() {
  const [selectedTerminal, setSelectedTerminal] = useState<string>('');
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: new Date(new Date().setHours(0, 0, 0, 0)),
    end: new Date(),
  });

  const { data: terminals = [] } = useTerminals();
  const { analytics, hourlyData, isLoading: isAnalyticsLoading } = useConversationAnalytics({
    terminalId: selectedTerminal,
    startDate: dateRange.start || new Date(new Date().setHours(0,0,0,0)),
    endDate: dateRange.end || new Date(),
  });

  const handleDateRangeChange = (dates: [Date | null, Date | null]) => {
    const [start, end] = dates;
    setDateRange({ start, end });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">会話統計分析</h1>
          <p className="mt-2 text-sm text-gray-700">
            AICOターミナルの会話データを統計的に分析・可視化します
          </p>
        </div>
        <div className="flex items-center text-indigo-600">
          <BarChart3 className="h-6 w-6 mr-2" />
          <span className="text-sm font-medium">統計分析モード</span>
        </div>
      </div>

      {/* フィルター */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              AICO端末
            </label>
            <TerminalSelect
              terminals={terminals}
              value={selectedTerminal}
              onChange={setSelectedTerminal}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              期間
            </label>
            <DateRangePicker
              startDate={dateRange.start}
              endDate={dateRange.end}
              onChange={handleDateRangeChange}
            />
          </div>
        </div>
      </div>

      {/* 統計情報 */}
      {isAnalyticsLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
        </div>
      ) : (
        <>
          {/* 概要カード */}
          <StatsOverview
            totalConversations={analytics.overview.totalConversations}
            totalMessages={analytics.overview.totalMessages}
            averagePerDay={analytics.overview.averagePerDay}
            peakHour={analytics.overview.peakHour}
          />

          {/* 頻出ワード */}
          <div className="bg-gradient-to-br from-purple-50 to-pink-50 p-8 rounded-xl shadow-lg border border-purple-100">
            <div className="flex items-center mb-6">
              <div className="w-1 h-8 bg-gradient-to-b from-purple-500 to-pink-500 rounded-full mr-3"></div>
              <div>
                <h3 className="text-2xl font-bold text-gray-900">頻出ワード分析</h3>
                <p className="text-sm text-gray-600 mt-1">クリックすると会話ログ詳細ページで該当する会話を表示します</p>
              </div>
              <Tag className="ml-auto h-8 w-8 text-purple-500" />
            </div>
            <WordCloud words={analytics.frequentWords} />
          </div>

          {/* グラフ */}
          <ConversationStatsCharts
            hourlyData={hourlyData}
            ageData={analytics.ageData}
            genderData={analytics.genderData}
            nationalityData={analytics.nationalityData}
          />
        </>
      )}
    </div>
  );
}

