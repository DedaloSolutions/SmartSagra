import type { jsPDF } from 'jspdf';

export type ReceiptStyle = 'title' | 'number' | 'total' | 'payment' | 'note';

export interface ReceiptRow {
  left: string,
  right: string,
  style?: ReceiptStyle
}

// Misure in millimetri, tranne i caratteri che sono in punti
const WIDTH = 80, MARGIN = 5, GAP = 3;
const POINT = 25.4 / 72;
const STYLES: { [K in ReceiptStyle | 'normal']: { size: number, bold: boolean, before: number, line?: boolean } } = {
  normal: { size: 9, bold: false, before: 0 },
  title: { size: 14, bold: true, before: 0 },
  number: { size: 16, bold: true, before: 2 },
  total: { size: 12, bold: true, before: 4, line: true },
  payment: { size: 9, bold: false, before: 2 },
  note: { size: 7, bold: false, before: 4 }
};

// Caratteri contenuti nei font standard dei PDF: gli altri renderebbero illeggibile tutta la riga
const SUPPORTED = new Set(new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 224 }, (_, i) => i + 32)));

function clean(text: string): string {
  return Array.from(text.normalize('NFC').replace(/\s/g, ' '))
    .map((char) => {
      if(SUPPORTED.has(char))
        return char;

      // Se possibile tolgo solo l'accento
      const base = char.normalize('NFD')[0];

      return SUPPORTED.has(base) ? base : '';
    })
    .join('').trim();
}

/**
 * Crea la ricevuta in PDF, larga come uno scontrino e alta quanto il contenuto
 */
export async function createReceiptPdf(rows: ReceiptRow[], title: string): Promise<jsPDF> {
  // Caricata solo quando serve, perché è pesante
  const { jsPDF } = await import('jspdf');

  const setFont = (document: jsPDF, { size, bold }: { size: number, bold: boolean }) => document.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);

  // Divido i testi lunghi su più righe, per conoscere l'altezza
  const ruler = new jsPDF({ unit: 'mm' });
  let y = MARGIN;

  const lines = rows.map(({ left, right, style }) => {
    const current = STYLES[style ?? 'normal'];
    const height = current.size * POINT * 1.35;
    setFont(ruler, current);

    const rightText = clean(right);
    const rightWidth = (rightText.length > 0) ? ruler.getTextWidth(rightText) + GAP : 0;
    const leftLines: string[] = ruler.splitTextToSize(clean(left), WIDTH - 2 * MARGIN - rightWidth);

    y += current.before;
    const top = y;
    y += height * leftLines.length;

    return { current, height, top, leftLines, rightText };
  });

  const document = new jsPDF({ unit: 'mm', format: [ WIDTH, Math.max(y + MARGIN, WIDTH + 1) ] });
  document.setProperties({ title });

  for(const { current, height, top, leftLines, rightText } of lines) {
    setFont(document, current);

    if(current.line) {
      document.setLineDashPattern([ 1, 1 ], 0);
      document.line(MARGIN, top - 1.5, WIDTH - MARGIN, top - 1.5);
    }

    leftLines.forEach((line, i) => document.text(line, MARGIN, top + height * i, { baseline: 'top' }));

    if(rightText.length > 0)
      document.text(rightText, WIDTH - MARGIN, top, { align: 'right', baseline: 'top' });
  }

  return document;
}
