import React from 'react';

interface ReceiptPaperProps {
  widthMm: 58 | 80;
  children: React.ReactNode;
  className?: string;
}

// 紙幅をmmで固定し、左右各5mmの余白を保証するラッパ
export function ReceiptPaper({ widthMm, children, className }: ReceiptPaperProps) {
  return (
    <div 
      className={`bg-white rounded-md shadow-lg border-2 border-gray-300 ${className || ''}`}
      style={{ width: `${widthMm}mm` }}
    >
      <div className="bg-gradient-to-b from-white to-gray-50 py-4" style={{ paddingLeft: '5mm', paddingRight: '5mm' }}>
        {children}
      </div>
      <div className="h-2 bg-gray-100 border-t-2 border-dashed border-gray-300" />
    </div>
  );
}


