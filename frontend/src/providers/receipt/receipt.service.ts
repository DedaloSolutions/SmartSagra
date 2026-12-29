import { Injectable } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { Order, Payment } from 'src/models';
import { DataService } from '../data/data.service';
import { LanguageService } from '../language/language.service';
import { RestException } from '../user/RestException';
import { UserService } from '../user/user.service';

@Injectable({
  providedIn: 'root'
})
export class ReceiptService {

  constructor(private toast: ToastController,
              private data: DataService,
              private language: LanguageService,
              private user: UserService) { }

  /**
   * Stampa la ricevuta non fiscale di un ordine
   */
  async print(orderId: number): Promise<void> {
    try {
      const [ order, payments ]: [ Order, Payment[] ] = await Promise.all([
        this.user.api('GET', 'order/' + orderId),
        this.user.api('GET', 'order/' + orderId + '/payments')
      ]);

      // Stampo da un documento separato, così il resto della pagina non viene coinvolto
      const frame = document.createElement('iframe');
      frame.className = 'receipt';
      frame.style.cssText = 'position: fixed; width: 0; height: 0; border: 0;';

      // Rimuovo la ricevuta precedente, se presente
      document.querySelector('iframe.receipt')?.remove();
      document.body.appendChild(frame);

      this.fill(frame.contentDocument!, order, payments.filter(({ cancelledAt }) => cancelledAt == undefined));

      frame.contentWindow!.focus();
      frame.contentWindow!.print();
    } catch (exception) {
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
  }

  private fill(document: Document, order: Order, payments: Payment[]): void {
    const price = (value: number) => this.language.formatPrice(value);
    const date = (value: string) => new Date(value).toLocaleString((this.language.getLanguage() === 'it') ? 'it-IT' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' });

    // Aggiunge una riga con testo a sinistra e a destra: uso textContent, quindi i nomi non vengono interpretati come HTML
    const row = (left: string, right: string = '', className: string = '') => {
      const element = document.createElement('div');
      element.className = 'row ' + className;

      for(const text of [ left, right ]) {
        const span = document.createElement('span');
        span.textContent = text;
        element.appendChild(span);
      }

      document.body.appendChild(element);
    };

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
    document.title = `SmartSagra ${order.id}`;

    row('SmartSagra', '', 'title');
    row(this.language.get('Non-fiscal receipt'));
    row(this.language.get('Order number'), order.id.toString(), 'number');
    row(date(order.createdAt));

    for(const plate of order.plates)
      row(`${plate.amount} × ${this.data.getOrderedPlate(plate).name}`, price(plate.amount * this.data.getOrderedPlate(plate).price));

    row(this.language.get('Total'), price(this.data.getTotal(order.plates)), 'total');

    for(const { method, amount, received, createdAt, cashier } of payments) {
      row(this.language.get((method === 'cash') ? 'Cash' : 'Online payment (simulated)'), price(amount), 'payment');

      if(received != undefined && received > amount) {
        row(this.language.get('Received amount'), price(received));
        row(this.language.get('Change'), price(received - amount));
      }

      row(date(createdAt), (cashier == undefined) ? '' : `${cashier.name} ${cashier.surname}`);
    }

    if(this.data.getDue(order) > 0)
      row(this.language.get('To pay'), price(this.data.getDue(order)), 'total');

    row(this.language.get('Document without fiscal value.'), '', 'note');
  }
}
