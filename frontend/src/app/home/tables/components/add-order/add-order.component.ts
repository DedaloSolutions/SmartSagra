import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { Order } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

interface PendingOrder {
  id: number | null,
  status: 'invalid' | 'waiting' | 'checking' | 'valid',
  order?: Omit<Order, 'id'>
}

@Component({
    selector: 'app-add-order',
    templateUrl: './add-order.component.html',
    styleUrls: ['./add-order.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: 'sheet-content' },
    standalone: false
})
export class AddOrderComponent {
  orders: PendingOrder[] = [{ id: null, status: 'waiting' }];

  constructor(private toast: ToastController,
              public modalCtrl: ModalController,
              public language: LanguageService,
              private user: UserService) { }


  /**
   * Controlla se il codice di un'ordine è valido
   * @param pendingOrder L'ordine da controllare
   */
  async check(pendingOrder: PendingOrder) {
    // Elimino l'ordine precedentemente caricato, se presente
    pendingOrder.order = undefined;

    const { id } = pendingOrder;

    // Un campo svuotato viene ignorato
    if(id == undefined) {
      pendingOrder.status = 'waiting';
      return;
    }

    // Aggiorno il flag
    pendingOrder.status = 'checking';

    try {
      // Eseguo la richiesta per ottenere l'ordine
      const order: Order = await this.user.api('GET', 'order/' + id);

      // Se nel frattempo il numero è cambiato, la risposta non serve più
      if(pendingOrder.id !== id)
        return;

      // Se nessun gruppo è selezionato, l'ordine è valido
      if(order.groupId == undefined) {
        // Salvo l'ordine e aggiorno lo stato
        pendingOrder.order = order;
        pendingOrder.status = 'valid';
      } else
        // Aggiorno lo stato
        pendingOrder.status = 'invalid';
    } catch (exception) {
      if(pendingOrder.id !== id)
        return;

      pendingOrder.status = 'invalid';

      // Un ordine inesistente è già segnalato sotto al campo
      if(exception instanceof RestException && exception.message === 'Order not found')
        return;

      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
  }

  /**
   * Inserisce una nuova riga vuota
   */
  createNewLine() {
    // Se l'ultimo ordine non è vuoto, aggiungo una nuova riga vuota
    if(this.orders[this.orders.length - 1].id != undefined)
      this.orders.push({ id: null, status: 'waiting' });
  }

  /**
   * Verifica se c'è almeno un codice e se sono tutti validi
   */
  get valid(): boolean {
    return this.orders.some(({ order }) => order != undefined) && this.orders.every(({ id, status }) => id == undefined || status === 'valid');
  }

  /**
   * Conferma l'aggiunta e chiude il modal
   */
  submit() {
    // Estrapolo gli ordini
    const orders = this.orders.filter(({ order }) => order != undefined).map(({ order }) => order) as Order[];

    // Chiudo il modal
    this.modalCtrl.dismiss(orders);
  }
}