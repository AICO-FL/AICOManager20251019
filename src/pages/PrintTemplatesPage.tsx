import { useState } from 'react';
import { Plus, FileText, Receipt, Eye, Edit, Trash2, FlaskConical } from 'lucide-react';
import { PrintTemplate, PrinterType } from '../types/template';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { ReceiptTemplatePreviewModal } from '../components/templates/ReceiptTemplatePreviewModal';
import { A4TemplatePreviewModal } from '../components/templates/A4TemplatePreviewModal';
import { AddReceiptTemplateModal } from '../components/templates/AddReceiptTemplateModal';
import { AddA4TemplateModal } from '../components/templates/AddA4TemplateModal';
import { Create80mmConfirmDialog } from '../components/templates/Create80mmConfirmDialog';
import { TemplateTestPrintModal } from '../components/templates/TemplateTestPrintModal';

// モックデータ
const mockTemplates: PrintTemplate[] = [
  {
    id: '1',
    name: '標準領収書（A4）',
    content: `領収書

日付: {{date}}
お客様名: {{customerName}}

商品名: {{productName}}
金額: {{amount}}円

上記、正に領収いたしました。

発行者: {{issuer}}`,
    printerType: 'A4',
    createdAt: '2025-10-08T10:00:00Z',
    updatedAt: '2025-10-08T10:00:00Z',
  },
  {
    id: '2',
    name: '請求書テンプレート',
    content: `請求書

請求書番号: {{invoiceNumber}}
日付: {{date}}
お客様名: {{customerName}}

項目: {{items}}
合計金額: {{totalAmount}}円
消費税: {{tax}}円

お支払い期限: {{dueDate}}`,
    printerType: 'A4',
    createdAt: '2025-10-07T14:30:00Z',
    updatedAt: '2025-10-08T09:15:00Z',
  },
  {
    id: '3',
    name: 'レシート（標準）',
    content58mm: `================
   AICO店舗
================
2025/10/09 10:30
----------------
商品A       ¥500
商品B       ¥300
商品C       ¥200
----------------
小計      ¥1,000
消費税       ¥100
合計      ¥1,100
----------------
お預かり  ¥2,000
お釣り      ¥900
================
ありがとうござい
ました
================`,
    printerType: 'RECEIPT',
    createdAt: '2025-10-06T08:00:00Z',
    updatedAt: '2025-10-06T08:00:00Z',
  },
  {
    id: '4',
    name: 'レシート（キャンペーン付き）',
    content58mm: `================
   AICO店舗
================
2025/10/09 14:20
----------------
商品A       ¥500
商品B       ¥300
セットC     ¥800
----------------
小計      ¥1,600
割引       -¥160
消費税      ¥144
合計      ¥1,584
----------------
お預かり  ¥2,000
お釣り      ¥416
================
★キャンペーン★
100円クーポン
プレゼント!
================
ありがとうござい
ました
================`,
    printerType: 'RECEIPT',
    createdAt: '2025-10-05T16:45:00Z',
    updatedAt: '2025-10-07T11:20:00Z',
  },
];

export function PrintTemplatesPage() {
  const [activeTab, setActiveTab] = useState<PrinterType>('A4');
  const [templates, setTemplates] = useState<PrintTemplate[]>(mockTemplates);
  const [previewTemplate, setPreviewTemplate] = useState<PrintTemplate | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isAddReceiptModalOpen, setIsAddReceiptModalOpen] = useState(false);
  const [isAddA4ModalOpen, setIsAddA4ModalOpen] = useState(false);
  const [is80mmConfirmOpen, setIs80mmConfirmOpen] = useState(false);
  const [saved58mmTemplate, setSaved58mmTemplate] = useState<PrintTemplate | null>(null);
  const [isTestPrintOpen, setIsTestPrintOpen] = useState(false);
  const [testPrintTarget, setTestPrintTarget] = useState<PrintTemplate | null>(null);

  // タブごとのテンプレートをフィルタリング
  const filteredTemplates = templates.filter(t => t.printerType === activeTab);
  const a4Count = templates.filter(t => t.printerType === 'A4').length;
  const receiptCount = templates.filter(t => t.printerType === 'RECEIPT').length;

  const handlePreview = (template: PrintTemplate) => {
    setPreviewTemplate(template);
    setIsPreviewOpen(true);
  };

  const handleEdit = (template: PrintTemplate) => {
    console.log('編集:', template);
    // TODO: 編集モーダルを開く
  };

  const handleTestPrint = (template: PrintTemplate) => {
    setTestPrintTarget(template);
    setIsTestPrintOpen(true);
  };

  const handleDelete = (template: PrintTemplate) => {
    if (confirm(`「${template.name}」を削除してもよろしいですか？`)) {
      console.log('削除:', template);
      // TODO: 削除処理
    }
  };

  const handleAddReceiptTemplate = (data: { 
    name: string; 
    content58mm?: string;
    content80mm?: string;
    receiptWidth: 58 | 80;
  }) => {
    const newTemplate: PrintTemplate = {
      id: Date.now().toString(),
      name: data.name,
      content58mm: data.content58mm,
      content80mm: data.content80mm,
      printerType: 'RECEIPT',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setTemplates([...templates, newTemplate]);
    console.log('レシートテンプレート追加:', newTemplate);
    
    // 58mmのみ作成した場合、80mm作成確認ダイアログを表示
    if (data.content58mm && !data.content80mm) {
      setSaved58mmTemplate(newTemplate);
      setIs80mmConfirmOpen(true);
    }
  };

  // 80mmバージョンを自動作成（中央揃え）
  const handleAutoCreate80mm = () => {
    if (!saved58mmTemplate || !saved58mmTemplate.content58mm) return;
    
    alert('58mmの内容を中央揃えで80mmバージョンとして自動作成します');
    
    // 58mmの内容を80mm幅で中央揃えに変換
    const convert58to80mm = (content58: string): string => {
      const lines = content58.split('\n');
      return lines.map(line => {
        const lineWidth = Array.from(line).reduce((acc, char) => {
          return acc + (char.match(/[^\x00-\x7F]/) ? 2 : 1);
        }, 0);
        
        if (lineWidth <= 32) {
          // 48文字幅に中央揃え
          const padding = Math.floor((48 - lineWidth) / 2);
          return ' '.repeat(padding) + line;
        }
        return line;
      }).join('\n');
    };
    
    // 既存テンプレートに80mm版を追加
    const updatedTemplate: PrintTemplate = {
      ...saved58mmTemplate,
      content80mm: convert58to80mm(saved58mmTemplate.content58mm),
      updatedAt: new Date().toISOString(),
    };
    
    setTemplates(templates.map(t => 
      t.id === saved58mmTemplate.id ? updatedTemplate : t
    ));
    console.log('80mmバージョン追加:', updatedTemplate);
    
    setIs80mmConfirmOpen(false);
    setSaved58mmTemplate(null);
    
    // 成功通知
    setTimeout(() => {
      alert(`✓ 80mmバージョンを自動作成しました\n※ 58mmの内容が中央揃えで表示されます`);
    }, 100);
  };

  // 80mmテンプレートを手動作成
  const handleManualCreate80mm = () => {
    // TODO: 編集モーダルを開く
    alert('編集画面を開いて手動で80mmテンプレートを作成します（実装予定）');
    setIs80mmConfirmOpen(false);
    setSaved58mmTemplate(null);
  };

  const handleAddA4Template = (data: { name: string; pdfFile: File }) => {
    // TODO: PDF機能実装時に対応
    console.log('A4テンプレート追加（準備中）:', data);
  };

  return (
    <div>
      {/* ヘッダー */}
      <div className="mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">印刷テンプレート管理</h1>
          <p className="mt-2 text-sm text-gray-700">
            A4プリンターとレシートプリンターのテンプレートを管理します
          </p>
        </div>
      </div>

      {/* タブナビゲーション */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('A4')}
            className={`
              flex items-center py-4 px-1 border-b-2 font-medium text-sm
              ${activeTab === 'A4'
                ? 'border-indigo-500 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }
            `}
          >
            <FileText className="h-5 w-5 mr-2" />
            A4プリンター
            <span className={`ml-2 py-0.5 px-2.5 rounded-full text-xs ${
              activeTab === 'A4' 
                ? 'bg-indigo-100 text-indigo-600' 
                : 'bg-gray-100 text-gray-600'
            }`}>
              {a4Count}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('RECEIPT')}
            className={`
              flex items-center py-4 px-1 border-b-2 font-medium text-sm
              ${activeTab === 'RECEIPT'
                ? 'border-indigo-500 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }
            `}
          >
            <Receipt className="h-5 w-5 mr-2" />
            レシートプリンター
            <span className={`ml-2 py-0.5 px-2.5 rounded-full text-xs ${
              activeTab === 'RECEIPT' 
                ? 'bg-indigo-100 text-indigo-600' 
                : 'bg-gray-100 text-gray-600'
            }`}>
              {receiptCount}
            </span>
          </button>
        </nav>
      </div>

      {/* タブコンテンツ内のボタン */}
      <div className="mb-4 flex justify-end">
        {activeTab === 'RECEIPT' && (
          <button
            onClick={() => setIsAddReceiptModalOpen(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <Plus className="h-4 w-4 mr-2" />
            レシートテンプレート追加
          </button>
        )}
        {activeTab === 'A4' && (
          <button
            onClick={() => setIsAddA4ModalOpen(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <Plus className="h-4 w-4 mr-2" />
            A4テンプレート追加
          </button>
        )}
      </div>

      {/* テンプレート一覧 */}
      <div className="bg-white shadow rounded-lg divide-y divide-gray-200">
        {filteredTemplates.length === 0 ? (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-100 mb-4">
              {activeTab === 'A4' ? (
                <FileText className="h-6 w-6 text-gray-400" />
              ) : (
                <Receipt className="h-6 w-6 text-gray-400" />
              )}
            </div>
            <h3 className="text-sm font-medium text-gray-900">
              {activeTab === 'A4' ? 'A4プリンター' : 'レシートプリンター'}用のテンプレートがありません
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              新規テンプレートを追加してください
            </p>
          </div>
        ) : (
          filteredTemplates.map((template) => (
            <div 
              key={template.id} 
              className="p-6 hover:bg-gray-50 transition-colors border-l-4"
              style={{ 
                borderLeftColor: template.printerType === 'A4' ? '#4F46E5' : '#10B981' 
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center flex-1 min-w-0">
                  {/* アイコン */}
                  <div className="flex-shrink-0">
                    {template.printerType === 'A4' ? (
                      <div className="w-12 h-12 rounded-lg bg-indigo-100 flex items-center justify-center">
                        <FileText className="h-6 w-6 text-indigo-600" />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-emerald-100 flex items-center justify-center">
                        <Receipt className="h-6 w-6 text-emerald-600" />
                      </div>
                    )}
                  </div>

                  {/* テンプレート情報 */}
                  <div className="ml-4 flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <h3 className="text-base font-medium text-gray-900 truncate">
                        {template.name}
                      </h3>
                      {/* レシートテンプレートのバージョン表示 */}
                      {template.printerType === 'RECEIPT' && (
                        template.content58mm && template.content80mm ? (
                          <span className="inline-block px-2 py-0.5 bg-indigo-100 text-indigo-800 text-xs rounded">
                            58mm/80mm
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 bg-blue-100 text-blue-800 text-xs rounded">
                            58mmのみ
                          </span>
                        )
                      )}
                    </div>
                    <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                      <span>
                        {template.printerType === 'A4' ? 'A4プリンター' : 'レシートプリンター'}
                      </span>
                      <span>•</span>
                      <span>
                        最終更新: {format(new Date(template.updatedAt), 'yyyy/MM/dd HH:mm', { locale: ja })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* アクションボタン */}
                <div className="flex items-center space-x-2 ml-4">
                  <button
                    onClick={() => handlePreview(template)}
                    className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                  >
                    <Eye className="h-4 w-4 mr-1.5" />
                    プレビュー
                  </button>
                  <button
                    onClick={() => handleTestPrint(template)}
                    className="inline-flex items-center px-3 py-2 text-sm font-medium text-emerald-700 bg-white border border-emerald-300 rounded-md hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500"
                  >
                    <FlaskConical className="h-4 w-4 mr-1.5" />
                    テスト印刷
                  </button>
                  <button
                    onClick={() => handleEdit(template)}
                    className="inline-flex items-center px-3 py-2 text-sm font-medium text-indigo-700 bg-white border border-indigo-300 rounded-md hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                  >
                    <Edit className="h-4 w-4 mr-1.5" />
                    編集
                  </button>
                  <button
                    onClick={() => handleDelete(template)}
                    className="inline-flex items-center px-3 py-2 text-sm font-medium text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* プレビューモーダル */}
      {previewTemplate?.printerType === 'RECEIPT' ? (
        <ReceiptTemplatePreviewModal
          template={previewTemplate}
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          onEdit={handleEdit}
        />
      ) : (
        <A4TemplatePreviewModal
          template={previewTemplate}
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          onEdit={handleEdit}
        />
      )}

      {/* レシートテンプレート追加モーダル */}
      <AddReceiptTemplateModal
        isOpen={isAddReceiptModalOpen}
        onClose={() => setIsAddReceiptModalOpen(false)}
        onSave={handleAddReceiptTemplate}
      />

      {/* A4テンプレート追加モーダル */}
      <AddA4TemplateModal
        isOpen={isAddA4ModalOpen}
        onClose={() => setIsAddA4ModalOpen(false)}
        onSave={handleAddA4Template}
      />

      {/* 80mmテンプレート作成確認ダイアログ */}
      <Create80mmConfirmDialog
        isOpen={is80mmConfirmOpen}
        templateName={saved58mmTemplate?.name || ''}
        onCreateManually={handleManualCreate80mm}
        onAutoCreate={handleAutoCreate80mm}
        onClose={() => {
          setIs80mmConfirmOpen(false);
          setSaved58mmTemplate(null);
        }}
      />

      {/* テンプレート テスト印刷モーダル */}
      <TemplateTestPrintModal
        isOpen={isTestPrintOpen}
        onClose={() => setIsTestPrintOpen(false)}
        template={testPrintTarget}
      />
    </div>
  );
}
