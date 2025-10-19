import React from 'react';
import { segmentGraphemes, graphemeDisplayWidth } from '../../utils/receiptText';

interface ReceiptTextGridProps {
  text: string;
  columns: number; // 58mm:32, 80mm:48
  fontSize: string; // e.g., '2.0mm'
}

// フォントに依存しない幅制御のため、1/2カラム単位で描画する
export function ReceiptTextGrid({ text, columns, fontSize }: ReceiptTextGridProps) {
  const lines = text.split('\n');
  return (
    <div style={{ width: '100%' }}>
      {lines.map((line, idx) => (
        <div
          key={idx}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            columnGap: 0,
            fontFamily: "'Courier New', monospace",
            fontSize,
            lineHeight: '1.4',
          }}
        >
          {segmentGraphemes(line).map((g, i) => {
            const spanCols = graphemeDisplayWidth(g);
            // スペースはNBSPにして可視的に幅を維持
            const content = g === ' ' ? '\u00A0' : g;
            return (
              <span
                key={i}
                style={{
                  gridColumn: `span ${spanCols || 1}`,
                  overflow: 'hidden',
                  whiteSpace: 'pre',
                }}
              >
                {content}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}


