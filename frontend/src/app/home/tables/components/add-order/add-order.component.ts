import { Component, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';

interface SimpleOrder {
  id: number | null,
  status: 'invalid' | 'waiting' | 'checking' | 'valid'
}

@Component({
  selector: 'app-add-order',
  templateUrl: './add-order.component.html',
  styleUrls: ['./add-order.component.scss'],
})
export class AddOrderComponent {
  orders: SimpleOrder[] = [{ id: null, status: 'waiting' }];

  constructor(public modalCtrl: ModalController) { }


  /**
   * Controlla se il codice di un'ordine è valido
   * @param order L'ordine da controllare
   */
  async check(order: SimpleOrder) {
    // Se sto già controllando, ignoro la funzione
    if(order.status === 'checking')
      return;

    // Aggiorno il flag
    order.status = 'checking';

    // TODO: Eseguo la richiesta per verificare se il codice è corretto
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Imposto il nuovo stato
    order.status = (Math.random() < 0.5) ? 'valid' : 'invalid';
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
   * Verifica se tutti i codici sono validi
   */
  get valid(): boolean {
    return this.orders.every(order => order.id === null || order.status === 'valid');
  }

  /**
   * Conferma l'aggiunta e chiude il modal
   */
  submit() {
    // Estrapolo gli id degli ordini
    const ids = this.orders.filter(({ id }) => id !== null).map(({ id }) => id);

    // Chiudo il modal
    this.modalCtrl.dismiss(ids);
  }
}
