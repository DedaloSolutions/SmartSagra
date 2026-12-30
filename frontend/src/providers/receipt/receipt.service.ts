import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { ToastController } from '@ionic/angular';
import { Order, Payment } from 'src/models';
import { DataService } from '../data/data.service';
import { LanguageService } from '../language/language.service';
import { RestException } from '../user/RestException';
import { UserService } from '../user/user.service';
import { createReceiptPdf, ReceiptRow } from './receipt-pdf';

@Injectable({
  providedIn: 'root'
})
export class ReceiptService {

  constructor(private toast: ToastController,
              private data: DataService,
              private language: LanguageService,
              private user: UserService) { }

  // Da telefoni e tablet la ricevuta viene condivisa in PDF, da computer viene stampata
  readonly shared: boolean = Capacitor.isNativePlatform() || (matchMedia('(pointer: coarse)').matches && this.canShareFiles());

  // Testo e icona dei pulsanti
  readonly label: string = this.shared ? 'Share receipt' : 'Print receipt';
  readonly icon: string = this.shared ? 'share-social-outline' : 'print-outline';


  /**
   * Controlla se il browser permette di condividere dei file: succede solo con https oppure da localhost
   */
  private canShareFiles(): boolean {
    return navigator.canShare?.({ files: [ new File([], 'ricevuta.pdf', { type: 'application/pdf' }) ] }) ?? false;
  }

  /**
   * Condivide o stampa la ricevuta non fiscale di un ordine
   */
  async open(orderId: number): Promise<void> {
    try {
      const [ order, payments ]: [ Order, Payment[] ] = await Promise.all([
        this.user.api('GET', 'order/' + orderId),
        this.user.api('GET', 'order/' + orderId + '/payments')
      ]);

      const rows = this.getRows(order, payments.filter(({ cancelledAt }) => cancelledAt == undefined));
      const title = `SmartSagra ${order.id}`;

      if(this.shared)
        await this.share(rows, title);
      else
        this.print(rows, title);
    } catch (exception) {
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
  }

  private async share(rows: ReceiptRow[], title: string): Promise<void> {
    const pdf = await createReceiptPdf(rows, title);
    const name = `${this.language.get('Receipt')} ${title}.pdf`.replace(/ /g, '-');

    try {
      if(Capacitor.isNativePlatform()) {
        // Le altre app possono leggere il file solo se è salvato: nella cache lo elimina il sistema quando serve spazio
        const { uri } = await Filesystem.writeFile({ path: name, directory: Directory.Cache, data: pdf.output('datauristring').split(',')[1] });

        await Share.share({ title, files: [ uri ] });
      } else
        await navigator.share({ title, files: [ new File([ pdf.output('blob') ], name, { type: 'application/pdf' }) ] });
    } catch (exception) {
      // Chi chiude la finestra di condivisione ha solo cambiato idea
      if(exception instanceof Error && (exception.name === 'AbortError' || exception.message === 'Share canceled'))
        return;

      throw exception;
    }
  }

  private print(rows: ReceiptRow[], title: string): void {
    // Stampo da un documento separato, così il resto della pagina non viene coinvolto
    const frame = document.createElement('iframe');
    frame.className = 'receipt';
    frame.style.cssText = 'position: fixed; width: 0; height: 0; border: 0;';

    // Rimuovo la ricevuta precedente, se presente
    document.querySelector('iframe.receipt')?.remove();
    document.body.appendChild(frame);

    this.fill(frame.contentDocument!, rows, title);

    frame.contentWindow!.focus();
    frame.contentWindow!.print();
  }

  private fill(document: Document, rows: ReceiptRow[], title: string): void {
    const style = document.createElement('style');
    style.textContent = `
      @page { margin: 8mm; }
      body { max-width: 72mm; margin: 0 auto; font: 12px/1.5 Arial, sans-serif; color: black; }
      .row { display: flex; justify-content: space-between; gap: 8px; }
      .row span:last-child { white-space: nowrap; }
      .title { font-size: 18px; font-weight: bold; }
      .number { margin: 8px 0; font-size: 22px; font-weight: bold; }
      .total { margin-top: 8px; padding-top: 8px; border-top: 1px dashed black; font-size: 16px; font-weight: bold; }
      .payment { margin-top: 8px; }
      .note { margin-top: 16px; font-size: 10px; }
    `;
    document.head.appendChild(style);
    document.title = title;

    for(const { left, right, style } of rows) {
      const element = document.createElement('div');
      element.className = 'row ' + (style ?? '');

      // Uso textContent, quindi i nomi non vengono interpretati come HTML
      for(const text of [ left, right ]) {
        const span = document.createElement('span');
        span.textContent = text;
        element.appendChild(span);
      }

      document.body.appendChild(element);
    }
  }

  /**
   * Ottiene le righe della ricevuta, uguali nella stampa e nel PDF
   */
  private getRows(order: Order, payments: Payment[]): ReceiptRow[] {
    const price = (value: number) => this.language.formatPrice(value);
    const date = (value: string) => new Date(value).toLocaleString((this.language.getLanguage() === 'it') ? 'it-IT' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' });

    const rows: ReceiptRow[] = [];
    const row = (left: string, right: string = '', style?: ReceiptRow['style']) => rows.push({ left, right, style });

    row('SmartSagra', '', 'title');
    row(this.language.get('Non-fiscal receipt'));
    row(this.language.get('Order number'), order.id.toString(), 'number');
    row(date(order.createdAt));

    for(const plate of order.plates)
      row(`${plate.amount} × ${this.data.getOrderedPlate(plate).name}`, price(plate.amount * this.data.getOrderedPlate(plate).price));

    if(this.data.getOffered(order.plates) > 0)
      row(this.language.get('Offered by the festival'), price(-this.data.getOffered(order.plates)));

    row(this.language.get('Total'), price(this.data.getTotal(order.plates)), 'total');

    for(const { method, amount, received, createdAt, cashier } of payments) {
      const [ cash, online ] = (amount < 0) ? [ 'Refund', 'Online refund (simulated)' ] : [ 'Cash', 'Online payment (simulated)' ];
      row(this.language.get((method === 'cash') ? cash : online), price(amount), 'payment');

      if(received != undefined && received > amount) {
        row(this.language.get('Received amount'), price(received));
        row(this.language.get('Change'), price(received - amount));
      }

      row(date(createdAt), (cashier == undefined) ? '' : `${cashier.name} ${cashier.surname}`);
    }

    if(this.data.getDue(order) > 0)
      row(this.language.get('To pay'), price(this.data.getDue(order)), 'total');

    if(this.data.getCredit(order) > 0)
      row(this.language.get('To collect at the cash desk'), price(this.data.getCredit(order)), 'total');

    row(this.language.get('Document without fiscal value.'), '', 'note');

    return rows;
  }
}
