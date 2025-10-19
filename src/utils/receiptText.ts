// 共通: レシート用プレーンテキスト整形ユーティリティ

export type ReceiptWidth = 58 | 80;
export type TextAlign = 'left' | 'center' | 'right';

export const COLUMNS: Record<ReceiptWidth, number> = {
  58: 32,
  80: 48,
};

// 書記素クラスタ分割（モダンブラウザは Intl.Segmenter で安定）
export function segmentGraphemes(input: string): string[] {
  try {
    // @ts-ignore
    if (typeof (Intl as any).Segmenter === 'function') {
      // @ts-ignore
      const seg = new (Intl as any).Segmenter('ja', { granularity: 'grapheme' });
      return Array.from(seg.segment(input), (s: any) => s.segment as string);
    }
  } catch {}
  return Array.from(input);
}

// East Asian Width 近似 + 絵文字/結合文字を考慮したクラスタ幅
// 返り値: 1 or 2 （列幅）。結合記号のみのクラスタは0だが、Segmenter使用時は基本発生しない。
export function graphemeDisplayWidth(grapheme: string): number {
  // 絵文字含む場合は2扱い（ZWJ合字含む）
  for (const cp of toCodePoints(grapheme)) {
    if (
      (cp >= 0x1F000 && cp <= 0x1FAFF) || // Emoji range (approx)
      cp === 0x200D // ZWJ in sequence
    ) {
      return 2;
    }
  }

  // 判定に使う代表コードポイント（先頭のBMPを優先）
  const first = toCodePoints(grapheme)[0] ?? 0;

  // 零幅結合など（単独クラスタはまれ）
  if (
    (first >= 0x0300 && first <= 0x036F) ||
    (first >= 0x1AB0 && first <= 0x1AFF) ||
    (first >= 0x1DC0 && first <= 0x1DFF) ||
    (first >= 0x20D0 && first <= 0x20FF) ||
    (first >= 0xFE20 && first <= 0xFE2F)
  ) {
    return 0;
  }

  // 明確に2列の主要レンジ（日本語レシートで必要な範囲を網羅）
  if (
    (first >= 0x3000 && first <= 0x303F) || // CJK punctuation + IDEOGRAPHIC SPACE
    (first >= 0x3040 && first <= 0x309F) || // Hiragana
    (first >= 0x30A0 && first <= 0x30FF) || // Katakana (includes 30FC)
    (first >= 0x3400 && first <= 0x4DBF) || // CJK Ext A
    (first >= 0x4E00 && first <= 0x9FFF) || // CJK Unified Ideographs
    (first >= 0xF900 && first <= 0xFAFF) || // CJK Compatibility Ideographs
    (first >= 0xFF01 && first <= 0xFF60) || // Fullwidth forms
    (first >= 0xFFE0 && first <= 0xFFE6) || // Fullwidth symbols
    (first >= 0xAC00 && first <= 0xD7A3) // Hangul syllables
  ) {
    return 2;
  }

  // 半角カナ、ASCII 等は1列
  // FF61-FF9F: Halfwidth Katakana
  return 1;
}

export function stringDisplayWidth(s: string): number {
  let sum = 0;
  for (const g of segmentGraphemes(s)) sum += graphemeDisplayWidth(g);
  return sum;
}

// 指定桁数で強制折返し
export function wrapByColumns(src: string, maxCols: number): string[] {
  const lines: string[] = [];
  let buffer = '';
  let width = 0;
  for (const g of segmentGraphemes(src)) {
    const w = graphemeDisplayWidth(g);
    if (width + w > maxCols) {
      lines.push(buffer);
      buffer = '';
      width = 0;
    }
    buffer += g;
    width += w;
  }
  lines.push(buffer);
  return lines;
}

// 揃え適用
export function applyAlign(src: string, maxCols: number, align: TextAlign): string {
  const w = stringDisplayWidth(src);
  const pad = Math.max(0, maxCols - w);
  if (align === 'center') {
    const left = Math.floor(pad / 2);
    return ' '.repeat(left) + src;
  }
  if (align === 'right') {
    return ' '.repeat(pad) + src;
  }
  return src; // left
}

// 1行を折返し＋揃えに通して複数行へ
export function processLine(line: string, maxCols: number, align: TextAlign): string[] {
  if (!line.trim()) return [''];
  const wrapped = wrapByColumns(line, maxCols);
  return wrapped.map((part) => applyAlign(part, maxCols, align));
}

// 複数行テキストを揃え固定で整形（簡易ユース用）
export function normalizeText(text: string, maxCols: number, align: TextAlign = 'left'): string {
  return text
    .split('\n')
    .flatMap((line) => processLine(line, maxCols, align))
    .join('\n');
}

// ユーティリティ: 文字列 -> コードポイント配列
function toCodePoints(s: string): number[] {
  const cps: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const code = s.codePointAt(i)!;
    cps.push(code);
    if (code > 0xffff) i++;
  }
  return cps;
}


