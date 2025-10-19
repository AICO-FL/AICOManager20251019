import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useCreatePrinter } from '../../hooks/usePrinters';
import { z } from 'zod';
import { CreatePrinterData, PrinterTerminal } from '../../types/printer';

const PrinterSchema = z.object({
  name: z.string().min(1, 'プリンター表示名は必須です'),
  terminalId: z.string().min(1, 'AICO端末を選択してください'),
  type: z.enum(['A4', 'RECEIPT'], { 
    errorMap: () => ({ message: 'プリンタータイプを選択してください' }) 
  }),
});

interface AddPrinterModalProps {
  isOpen: boolean;
  onClose: () => void;
  preSelectedTerminalId?: string | null;
  printerTerminals: PrinterTerminal[];
}

interface PrinterFormData {
  name: string;
  terminalId: string;
  type: 'A4' | 'RECEIPT';
}

export function AddPrinterModal({ isOpen, onClose, preSelectedTerminalId, printerTerminals }: AddPrinterModalProps) {
  const createPrinter = useCreatePrinter();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    watch,
    setValue,
  } = useForm<PrinterFormData>({
    resolver: zodResolver(PrinterSchema),
    defaultValues: {
      name: '',
      terminalId: '',
      type: 'A4',
    },
  });

  // 事前選択されたAICO端末がある場合は初期値に設定
  useEffect(() => {
    if (preSelectedTerminalId && isOpen) {
      setValue('terminalId', preSelectedTerminalId);
    } else if (isOpen) {
      // モーダルが開かれた時にリセット
      reset();
    }
  }, [preSelectedTerminalId, isOpen, setValue, reset]);

  const selectedTerminalId = watch('terminalId');
  const selectedType = watch('type');
  
  // 選択された端末の既存プリンターをチェック
  const selectedTerminal = printerTerminals.find(t => t.id === selectedTerminalId);
  const hasA4Printer = selectedTerminal?.printers?.some(p => p.type === 'A4') || false;
  const hasReceiptPrinter = selectedTerminal?.printers?.some(p => p.type === 'RECEIPT') || false;
  
  // 選択されたタイプが既に存在するかチェック
  const typeAlreadyExists = (selectedType === 'A4' && hasA4Printer) || 
                           (selectedType === 'RECEIPT' && hasReceiptPrinter);

  const onSubmit = async (data: PrinterFormData) => {
    try {
      setError(null);
      
      // 最終チェック
      if (typeAlreadyExists) {
        setError(`選択されたAICO端末には既に${data.type === 'A4' ? 'A4プリンター' : 'レシートプリンター'}が登録されています`);
        return;
      }

      // 選択されたターミナルからaicoIdを取得
      const terminal = printerTerminals.find(t => t.id === data.terminalId);
      if (!terminal) {
        setError('選択されたAICO端末が見つかりません');
        return;
      }

      // printerIdを生成（タイプに基づいて）
      const printerId = data.type === 'A4' ? 'a4-printer' : 'receipt-printer';

      const createData: CreatePrinterData = {
        printerId,
        aicoId: terminal.aicoId,
        name: data.name,
        type: data.type,
      };

      await createPrinter.mutateAsync(createData);
      reset();
      onClose();
    } catch (err: any) {
      if (err.response?.status === 409) {
        setError('このAICO端末には既に同じタイプのプリンターが登録されています');
      } else {
        setError(err.message || 'プリンターの登録に失敗しました');
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-medium">プリンター追加</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-4">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {/* プリンター表示名 */}
          <div>
            <label className="block text-sm font-medium text-gray-700">
              プリンター表示名 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              {...register('name')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
              placeholder="1F受付プリンター"
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
            )}
          </div>

          {/* AICO端末選択（事前選択がない場合のみ表示） */}
          {!preSelectedTerminalId ? (
            <div>
              <label className="block text-sm font-medium text-gray-700">
                AICO端末 <span className="text-red-500">*</span>
              </label>
              <select
                {...register('terminalId')}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
              >
                <option value="">AICO端末を選択してください</option>
                {printerTerminals.map((terminal) => (
                  <option key={terminal.id} value={terminal.id}>
                    {terminal.name} ({terminal.aicoId}) - {terminal.printers.length}/2台使用中
                  </option>
                ))}
              </select>
              {errors.terminalId && (
                <p className="mt-1 text-sm text-red-600">{errors.terminalId.message}</p>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700">
                AICO端末
              </label>
              <div className="mt-1 block w-full rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-gray-700">
                {selectedTerminal ? (
                  <>
                    {selectedTerminal.name} ({selectedTerminal.aicoId})
                    <span className="ml-2 text-sm text-gray-500">
                      - {selectedTerminal.printers.length}/2台使用中
                    </span>
                  </>
                ) : (
                  '読み込み中...'
                )}
              </div>
            </div>
          )}

          {/* プリンタータイプ選択 */}
          <div>
            <label className="block text-sm font-medium text-gray-700">
              プリンタータイプ <span className="text-red-500">*</span>
            </label>
            <select
              {...register('type')}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
            >
              <option value="A4" disabled={hasA4Printer}>
                A4プリンター {hasA4Printer && '(登録済み)'}
              </option>
              <option value="RECEIPT" disabled={hasReceiptPrinter}>
                レシートプリンター {hasReceiptPrinter && '(登録済み)'}
              </option>
            </select>
            {errors.type && (
              <p className="mt-1 text-sm text-red-600">{errors.type.message}</p>
            )}
            {typeAlreadyExists && (
              <p className="mt-1 text-sm text-orange-600">
                選択されたAICO端末には既に{selectedType === 'A4' ? 'A4プリンター' : 'レシートプリンター'}が登録されています
              </p>
            )}
          </div>


          {/* 説明テキスト */}
          <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
            <p className="text-sm text-blue-700">
              プリンターの詳細情報（IPアドレス、モデル等）は、プリンターコントローラーから自動的に検出されます。
            </p>
          </div>

          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isSubmitting || typeAlreadyExists}
              className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? '登録中...' : '追加'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
