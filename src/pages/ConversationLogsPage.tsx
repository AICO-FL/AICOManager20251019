import { useState, useEffect } from 'react';
import { Download, FileText } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useConversationLogs } from '../hooks/useConversationLogs';
import { useTerminals } from '../hooks/useTerminals';
import { ConversationList } from '../components/logs/ConversationList';
import { DateRangePicker } from '../components/logs/DateRangePicker';
import { SearchBar } from '../components/logs/SearchBar';
import { TerminalSelect } from '../components/logs/TerminalSelect';
import 'react-datepicker/dist/react-datepicker.css';

export function ConversationLogsPage() {
  const [searchParams] = useSearchParams();
  const [selectedTerminal, setSelectedTerminal] = useState<string>('');
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: new Date(new Date().setHours(0, 0, 0, 0)),
    end: new Date(),
  });
  const [keyword, setKeyword] = useState('');

  // URLのクエリパラメータからキーワードを取得
  useEffect(() => {
    const urlKeyword = searchParams.get('keyword');
    if (urlKeyword) {
      setKeyword(urlKeyword);
    }
  }, [searchParams]);

  const { data: terminals = [] } = useTerminals();
  const { logs, isLoading, error, downloadCsv } = useConversationLogs({
    terminalId: selectedTerminal,
    startDate: dateRange.start || new Date(new Date().setHours(0,0,0,0)),
    endDate: dateRange.end || new Date(),
    keyword,
  });

  const handleDateRangeChange = (dates: [Date | null, Date | null]) => {
    const [start, end] = dates;
    setDateRange({ start, end });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">会話ログ詳細</h1>
          <p className="mt-2 text-sm text-gray-700">
            AICOターミナルの会話履歴を確認・検索できます
          </p>
        </div>
        <div className="flex items-center text-gray-600">
          <FileText className="h-6 w-6 mr-2" />
          <span className="text-sm font-medium">ログ閲覧モード</span>
        </div>
      </div>

      {/* フィルター */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 mb-4">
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

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              キーワード検索
            </label>
            <div className="relative">
              <SearchBar value={keyword} onChange={setKeyword} />
              {searchParams.get('keyword') && (
                <div className="mt-1">
                  <span className="inline-flex items-center px-2 py-1 text-xs font-medium text-purple-700 bg-purple-100 rounded">
                    統計分析から: {searchParams.get('keyword')}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            onClick={downloadCsv}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <Download className="h-4 w-4 mr-2" />
            CSVダウンロード
          </button>
        </div>
      </div>

      {/* 会話ログ */}
      <div className="bg-white shadow rounded-lg p-6">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
          </div>
        ) : error ? (
          <div className="bg-red-50 p-4 rounded-md">
            <p className="text-red-700">エラーが発生しました: {error.message}</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">会話ログがありません</p>
          </div>
        ) : (
          <ConversationList conversations={logs} />
        )}
      </div>
    </div>
  );
}

