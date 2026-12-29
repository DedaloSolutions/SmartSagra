import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { Order } from 'src/models';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-previous-orders',
    templateUrl: './previous-orders.page.html',
    styleUrls: ['./previous-orders.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class PreviousOrdersPage implements OnInit, OnDestroy {
  orders: Order[] = [];
  loading: boolean = true;

  constructor(private toast: ToastController,
              public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  ngOnInit(): void {
    // Aggiorno gli ordini quando cambiano e dopo una riconnessione
    this.user.socket?.on('order:add', this.load);
    this.user.socket?.on('order:edit', this.onOrderEdit);
    this.user.socket?.on('connect', this.load);
  }

  ngOnDestroy(): void {
    this.user.socket?.off('order:add', this.load);
    this.user.socket?.off('order:edit', this.onOrderEdit);
    this.user.socket?.off('connect', this.load);
  }

  ionViewWillEnter() {
    this.load();
  }

  private onOrderEdit = (order: Order) => {
    this.orders = this.orders.map((current) => (current.id === order.id) ? order : current);
  }

  private load = async (): Promise<void> => {
    try {
      // Effettuo la richiesta
      this.orders = await this.user.api('GET', 'order/list');
    } catch (exception) {
      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    } finally {
      this.loading = false;
    }
  }

}
