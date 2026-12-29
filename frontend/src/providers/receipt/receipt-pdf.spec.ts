import { createReceiptPdf, ReceiptRow } from './receipt-pdf';

const ROWS: ReceiptRow[] = [
  { left: 'SmartSagra', right: '', style: 'title' },
  { left: 'Ricevuta non fiscale', right: '' },
  { left: 'Numero ordine', right: '128', style: 'number' },
  { left: '29/12/26, 21:15', right: '' },
  { left: '2 × Tagliatelle al ragù di cinghiale con funghi porcini e pecorino stagionato', right: '19,00\u00a0€' },
  { left: '1 × Caffè 🍝 Ždár', right: '1,50\u00a0€' },
  { left: 'Totale', right: '20,50\u00a0€', style: 'total' },
  { left: 'Contanti', right: '20,50\u00a0€', style: 'payment' },
  { left: 'Importo ricevuto', right: '50,00\u00a0€' },
  { left: 'Resto', right: '29,50\u00a0€' },
  { left: 'Documento senza valore fiscale.', right: '', style: 'note' }
];

describe('createReceiptPdf', () => {
  it('crea una sola pagina alta quanto il contenuto', async () => {
    const short = await createReceiptPdf(ROWS.slice(0, 3), 'SmartSagra 128');
    const long = await createReceiptPdf([ ...ROWS, ...Array.from({ length: 60 }, () => ROWS[4]) ], 'SmartSagra 128');

    expect(short.getNumberOfPages()).toBe(1);
    expect(long.getNumberOfPages()).toBe(1);
    expect(long.internal.pageSize.getWidth()).toBeCloseTo(80);
    expect(long.internal.pageSize.getHeight()).toBeGreaterThan(short.internal.pageSize.getHeight());
  });

  it('toglie i caratteri che un PDF non può mostrare', async () => {
    const text = (await createReceiptPdf(ROWS, 'SmartSagra 128')).output();

    expect(text).toContain('Caffè');
    expect(text).toContain('\u008edár'); // Ž, nella codifica dei PDF
    expect(text).toContain('Ricevuta non fiscale');
    expect(text).not.toContain('🍝');
  });
});
