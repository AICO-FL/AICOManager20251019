import { useState, useRef, useEffect } from 'react';
import { X } from 'lucide-react';
import { AlignLeft, AlignCenter, AlignRight, Minus } from 'lucide-react';
import { ReceiptPaper } from './ReceiptPaper';
import { ReceiptTextGrid } from './ReceiptTextGrid';
import { COLUMNS, processLine, stringDisplayWidth, segmentGraphemes, graphemeDisplayWidth } from '../../utils/receiptText';

interface AddReceiptTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { 
    name: string; 
    content58mm?: string;
    content80mm?: string;
    receiptWidth: 58 | 80;
  }) => void;
  initialContent?: string;    // 80mm作成時のコピー元
  initialName?: string;
  receiptWidth?: 58 | 80;
  basedOnTemplateName?: string;
}

export function AddReceiptTemplateModal({ 
  isOpen, 
  onClose,
  onSave,
  initialContent = '',
  initialName = '',
  receiptWidth: propReceiptWidth = 58,
  basedOnTemplateName
}: AddReceiptTemplateModalProps) {
  const [name, setName] = useState(initialName);
  const receiptWidth = propReceiptWidth;
  const [previewContent, setPreviewContent] = useState('');
  const editorRef = useRef<HTMLDivElement>(null);
  const colCount = COLUMNS[receiptWidth];

  // 初期コンテンツを設定（モーダル表示時/初期値変更時）
  useEffect(() => {
    if (!isOpen) return;
    if (initialContent && editorRef.current) {
      editorRef.current.innerHTML = initialContent;
      handleInput();
    }
  }, [isOpen, initialContent]);

  // 共通 util を用いるための薄いラッパ
  const getCharWidth = (str: string): number => stringDisplayWidth(str);

  // 指定テキストを幅で折り返して返す（共通 util 版）
  const wrapLineByWidth = (src: string, maxChars: number): string[] => {
    // processLine は揃えも適用するため、ここでは left 固定で行う
    return processLine(src, maxChars, 'left');
  };

  // エディタの内容をプレーンテキストに変換（強制折返し＋揃え補正）
  const convertToPlainText = (): string => {
    if (!editorRef.current) return '';
    
    const maxWidth = receiptWidth === 58 ? 32 : 48; // 半角文字数
    const lines: string[] = [];
    
    // innerTextを使用して実際のテキストを取得し、行ごとに処理
    const rawText = editorRef.current.innerText || '';
    const rawLines = rawText.split('\n');
    
    rawLines.forEach((line) => {
      // 対応するDOM要素を探してスタイルを取得
      const divElements = Array.from(editorRef.current?.querySelectorAll('div') || []);
      let align = 'left';
      
      // 各div要素のテキストと比較
      for (const div of divElements) {
        if (div.textContent?.trim() === line.trim() && line.trim()) {
          align = window.getComputedStyle(div as HTMLElement).textAlign || 'left';
          break;
        }
      }
      
      // 空行はそのまま
      if (!line.trim()) {
        lines.push('');
        return;
      }

      // 強制折返し（全角=2, 半角=1）
      const wrappedParts = wrapLineByWidth(line, maxWidth);
      wrappedParts.forEach((part) => {
        // 揃え適用は共通関数側に寄せるならここで呼ぶが、
        // wrapLineByWidth では left 固定にしているため手動適用
        const textWidth = getCharWidth(part);
        const pad = Math.max(0, maxWidth - textWidth);
        if (align === 'center' && pad > 0) {
          lines.push(' '.repeat(Math.floor(pad / 2)) + part);
        } else if (align === 'right' && pad > 0) {
          lines.push(' '.repeat(pad) + part);
        } else {
          lines.push(part);
        }
      });
    });
    
    return lines.join('\n');
  };

  // エディタの内容が変更されたときにプレビューを更新
  const handleInput = () => {
    const plainText = convertToPlainText();
    setPreviewContent(plainText);
    console.log('変換結果:', plainText); // デバッグ用
  };

  // 指定テキストを幅で折り返して返す（書記素クラスタ幅で厳密に判定）。
  // initialWidth は現在行の既存幅（0〜maxChars）。\n は幅0で即改行。
  const wrapToWidth = (src: string, maxChars: number, initialWidth = 0): string => {
    let out = '';
    let lineWidth = initialWidth;
    const graphemes = segmentGraphemes(src);
    for (const g of graphemes) {
      if (g === '\n') { // 明示改行
        out += '\n';
        lineWidth = 0;
        continue;
      }
      const w = graphemeDisplayWidth(g) || 1;
      if (lineWidth + w > maxChars) {
        out += '\n';
        lineWidth = 0;
      }
      out += g;
      lineWidth += w;
    }
    return out;
  };

  // 任意の挿入テキストを厳格に幅判定しながら挿入
  const insertTextStrict = (text: string) => {
    const maxChars = colCount;
    const current = getCurrentLineWidth();
    const wrapped = wrapToWidth(text, maxChars, current);
    document.execCommand('insertText', false, wrapped);
  };

  // 現在のキャレット位置の「直前改行からの行幅」を取得
  const getCurrentLineWidth = (): number => {
    if (!editorRef.current) return 0;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return 0;
    const range = sel.getRangeAt(0).cloneRange();
    const fromStart = document.createRange();
    fromStart.selectNodeContents(editorRef.current);
    try {
      fromStart.setEnd(range.endContainer, range.endOffset);
    } catch {
      return 0;
    }
    const textBefore = fromStart.toString();
    const lastNl = textBefore.lastIndexOf('\n');
    const currentLine = textBefore.slice(lastNl + 1);
    return getCharWidth(currentLine);
  };

  // IME・通常文字・改行を強制整形するための beforeInput ハンドラ
  const handleBeforeInput = (e: React.FormEvent<HTMLDivElement>) => {
    const ev: any = (e as any).nativeEvent;
    const inputType: string = ev?.inputType || '';
    const data: string = ev?.data || '';

    // 文字入力（IME確定含む）
    if (inputType === 'insertText' || inputType === 'insertCompositionText') {
      e.preventDefault();
      insertTextStrict(data);
      handleInput();
      return;
    }

    // Enter などの改行
    if (inputType === 'insertLineBreak' || inputType === 'insertParagraph') {
      e.preventDefault();
      insertTextStrict('\n');
      handleInput();
    }
  };

  // ツールバーの操作
  const applyFormat = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    handleInput();
    editorRef.current?.focus();
  };

  // 罫線挿入（現在行の残り幅を埋める。行頭ならフル幅）
  const insertDivider = () => {
    const dividerChar = '=';
    let remaining = colCount - getCurrentLineWidth();
    if (remaining <= 0) {
      // 行がいっぱいなら改行してからフル幅
      insertTextStrict('\n');
      remaining = colCount;
    }
    const divider = dividerChar.repeat(remaining);
    insertTextStrict(divider);
    insertTextStrict('\n');
    handleInput();
  };

  const handleSave = () => {
    if (!name.trim()) {
      alert('テンプレート名を入力してください');
      return;
    }
    
    const plainTextContent = convertToPlainText();
    
    onSave({
      name: name.trim(),
      content58mm: receiptWidth === 58 ? plainTextContent : undefined,
      content80mm: receiptWidth === 80 ? plainTextContent : undefined,
      receiptWidth
    });
    
    // リセット
    setName('');
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
    }
    setPreviewContent('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden">
        {/* ヘッダー */}
        <div className="flex items-center justify-between p-6 border-b flex-shrink-0">
          <div>
            <h3 className="text-lg font-medium text-gray-900">
              レシートテンプレート作成
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              左側で編集、右側でプレビュー確認
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* テンプレート名入力 */}
        <div className="px-6 pt-4 flex-shrink-0">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            テンプレート名 <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="例: 標準レシート"
          />
        </div>

        {/* エディタとプレビュー */}
        <div className="flex-1 flex overflow-hidden">
          {/* 左側：エディタ */}
          <div className="w-1/2 border-r flex flex-col">
            {/* ツールバー */}
            <div className="p-4 border-b bg-gray-50 flex-shrink-0">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => applyFormat('justifyLeft')}
                  className="p-2 hover:bg-gray-200 rounded"
                  title="左揃え"
                >
                  <AlignLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => applyFormat('justifyCenter')}
                  className="p-2 hover:bg-gray-200 rounded"
                  title="中央揃え"
                >
                  <AlignCenter className="h-4 w-4" />
                </button>
                <button
                  onClick={() => applyFormat('justifyRight')}
                  className="p-2 hover:bg-gray-200 rounded"
                  title="右揃え"
                >
                  <AlignRight className="h-4 w-4" />
                </button>
                
                <div className="w-px h-6 bg-gray-300 mx-2"></div>
                
                {/* フォントサイズ変更は一旦無効化 */}
                
                <div className="w-px h-6 bg-gray-300 mx-2"></div>
                
                <button
                  onClick={insertDivider}
                  className="p-2 hover:bg-gray-200 rounded"
                  title="罫線挿入"
                >
                  <Minus className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                {receiptWidth === 58 ? '全角16文字（半角32文字）' : '全角24文字（半角48文字）'}以内で入力
              </p>
              {basedOnTemplateName && (
                <p className="text-xs text-indigo-600 mt-1">
                  「{basedOnTemplateName}」から{receiptWidth}mm用にコピー
                </p>
              )}
            </div>

            {/* エディタエリア（表示はGrid、入力は透明テキスト） */}
            <div className="flex-1 p-4 overflow-y-auto flex justify-center items-start">
              <ReceiptPaper widthMm={receiptWidth}>
                <div className="relative" style={{ minHeight: '400px' }}>
                  <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 0 }}>
                    <ReceiptTextGrid text={previewContent || ''} columns={colCount} fontSize={receiptWidth === 58 ? '2.0mm' : '2.3mm'} />
                  </div>
                  <div
                    ref={editorRef}
                    contentEditable
                    onInput={handleInput}
                    onBeforeInput={handleBeforeInput}
                    onPaste={(e) => {
                      e.preventDefault();
                      const text = e.clipboardData.getData('text/plain');
                      insertTextStrict(text);
                      handleInput();
                    }}
                    onKeyDown={() => {}}
                    className="focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    style={{ 
                      fontFamily: "'Courier New', monospace",
                      fontSize: receiptWidth === 58 ? '2.0mm' : '2.3mm',
                      lineHeight: '1.4',
                      whiteSpace: 'pre',
                      overflowWrap: 'normal',
                      wordBreak: 'keep-all',
                      minHeight: '400px',
                      width: '100%',
                      margin: 0,
                      overflowX: 'hidden',
                      color: 'transparent',
                      caretColor: '#111',
                      background: 'transparent',
                      position: 'relative',
                      zIndex: 1
                    }}
                  />
                </div>
              </ReceiptPaper>
            </div>
          </div>

          {/* 右側：プレビュー */}
          <div className="w-1/2 p-6 bg-gray-100 overflow-y-auto flex items-start justify-center">
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-4 text-center">
                プレビュー（{receiptWidth}mm / 印字幅約{receiptWidth === 58 ? 48 : 72}mm）
              </h4>
              <p className="text-xs text-gray-500 mb-2 text-center">
                ※ プレーンテキスト形式で保存されます
              </p>
              <ReceiptPaper widthMm={receiptWidth}>
                <ReceiptTextGrid text={previewContent || '（プレビュー）'} columns={colCount} fontSize={receiptWidth === 58 ? '2.0mm' : '2.3mm'} />
              </ReceiptPaper>
            </div>
          </div>
        </div>

        {/* フッター */}
        <div className="flex justify-end items-center space-x-3 p-6 border-t bg-gray-50 flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            キャンセル
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}

