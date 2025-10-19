import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { useActions } from '../../hooks/useActions';
import { parseActionsCSV } from '../../utils/csvHelper';

export function ImportButton() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { importActions, refetch } = useActions();
  const [isImporting, setIsImporting] = useState(false);

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsImporting(true);
      const reader = new FileReader();
      
      reader.onload = async (e) => {
        try {
          const csvText = e.target?.result as string;
          console.log('CSV content:', csvText); // デバッグ用

          const actions = await parseActionsCSV(csvText);
          console.log('Parsed actions:', actions); // デバッグ用

          if (actions.length === 0) {
            throw new Error('インポートするアクションがありません');
          }

          const confirmed = window.confirm(
            `${actions.length}件のアクションを既存のアクションに追加します。\n` +
            'よろしいですか？\n\n' +
            '※既存のアクションは保持されます'
          );

          if (confirmed) {
            console.log('Starting import...'); // デバッグ用
            const importedActions = await importActions(actions);
            console.log('Import completed:', importedActions); // デバッグ用
            
            console.log('Refetching data...'); // デバッグ用
            await refetch();
            console.log('Refetch completed'); // デバッグ用
            
            alert('アクションのインポートが完了しました');
          }
        } catch (error: any) {
          console.error('Import process error:', error); // デバッグ用
          alert(error.message || 'CSVの解析に失敗しました');
        }
      };

      reader.onerror = (error) => {
        console.error('File reading error:', error); // デバッグ用
        alert('ファイルの読み込みに失敗しました');
      };

      reader.readAsText(file);
    } catch (error: any) {
      console.error('Overall import error:', error); // デバッグ用
      alert(error.message || 'CSVのインポートに失敗しました');
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <>
      <input
        type="file"
        ref={fileInputRef}
        accept=".csv"
        onChange={handleImport}
        className="hidden"
        id="csv-upload"
      />
      <label
        htmlFor="csv-upload"
        className={`
          inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm 
          text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 cursor-pointer
          ${isImporting ? 'opacity-50 cursor-not-allowed' : ''}
        `}
      >
        <Upload className="h-4 w-4 mr-2" />
        {isImporting ? 'インポート中...' : 'CSVインポート'}
      </label>
    </>
  );
}