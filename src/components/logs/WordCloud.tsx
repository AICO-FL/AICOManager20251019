import { useNavigate } from 'react-router-dom';

interface WordFrequency {
  word: string;
  count: number;
}

interface WordCloudProps {
  words: WordFrequency[];
}

export function WordCloud({ words }: WordCloudProps) {
  const navigate = useNavigate();

  if (!words || words.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">頻出ワードがありません</p>
      </div>
    );
  }

  // 最大・最小カウントを取得
  const maxCount = Math.max(...words.map(w => w.count));
  const minCount = Math.min(...words.map(w => w.count));

  // カウントに基づいてフォントサイズを計算（12px～48px）
  const getFontSize = (count: number) => {
    if (maxCount === minCount) return 24;
    const ratio = (count - minCount) / (maxCount - minCount);
    return 12 + ratio * 36;
  };

  // カウントに基づいて色を決定
  const getColor = (count: number) => {
    if (maxCount === minCount) return 'text-indigo-600';
    const ratio = (count - minCount) / (maxCount - minCount);
    
    if (ratio > 0.7) return 'text-indigo-700';
    if (ratio > 0.5) return 'text-indigo-600';
    if (ratio > 0.3) return 'text-indigo-500';
    if (ratio > 0.1) return 'text-indigo-400';
    return 'text-indigo-300';
  };

  const handleWordClick = (word: string) => {
    // 会話ログ詳細ページに遷移し、キーワードをクエリパラメータで渡す
    navigate(`/conversation/logs?keyword=${encodeURIComponent(word)}`);
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-4 p-8">
      {words.map((item, index) => (
        <button
          key={`${item.word}-${index}`}
          onClick={() => handleWordClick(item.word)}
          className={`
            ${getColor(item.count)}
            hover:opacity-70
            transition-all
            duration-200
            font-bold
            cursor-pointer
            px-2
            py-1
            rounded
            hover:bg-indigo-50
            hover:scale-110
            transform
          `}
          style={{ fontSize: `${getFontSize(item.count)}px` }}
          title={`${item.word}: ${item.count}回`}
        >
          {item.word}
        </button>
      ))}
    </div>
  );
}

