import { Component, ChangeDetectionStrategy, OnDestroy, OnInit } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { Plate } from 'src/models';
import { DataService, LanguageService, UserService } from 'src/providers';
import { GetPlateImagePipe } from 'src/custom/pipes/get-plate-image/get-plate-image.pipe';

interface NavigationItem {
  label: string,
  short?: string, // Nome per le barre strette di telefono e tablet
  icon: string,
  url: string,
  alert?: boolean // Segnala un tavolo che aspetta il cameriere
}

// Voci del menu di ogni ruolo, dalla più usata. I camerieri hanno invece i propri tavoli
const ITEMS: { [role: string]: NavigationItem[] } = {
  User: [
    { label: 'Order', icon: 'fast-food-outline', url: '/home' },
    { label: 'Your orders', short: 'Orders', icon: 'receipt-outline', url: '/home/previous-orders' },
    { label: 'Book a table', short: 'Book', icon: 'calendar-outline', url: '/home/bookings' }
  ],
  Cashier: [
    { label: 'Cash register', icon: 'cash-outline', url: '/home/cash-register' },
    { label: 'Payments', icon: 'receipt-outline', url: '/home/payments' }
  ],
  Receptionist: [
    { label: 'Manage tables', short: 'Tables', icon: 'grid-outline', url: '/home/tables' },
    { label: 'Bookings', short: 'Booked tables', icon: 'calendar-outline', url: '/home/manage-bookings' }
  ],
  Cook: [
    { label: 'Kitchen', icon: 'restaurant-outline', url: '/home/kitchen' }
  ],
  Administrator: [
    { label: 'Manage tables', short: 'Tables', icon: 'grid-outline', url: '/home/tables' },
    { label: 'Cash register', icon: 'cash-outline', url: '/home/cash-register' },
    { label: 'Menu', icon: 'fast-food-outline', url: '/home/menu' },
    { label: 'Kitchen', icon: 'restaurant-outline', url: '/home/kitchen' },
    { label: 'Bookings', short: 'Booked tables', icon: 'calendar-outline', url: '/home/manage-bookings' },
    { label: 'Payments', icon: 'receipt-outline', url: '/home/payments' },
    { label: 'Summary', icon: 'bar-chart-outline', url: '/home/report' },
    { label: 'Manage users', short: 'Users', icon: 'people-outline', url: '/home/users' },
    { label: 'Settings', icon: 'settings-outline', url: '/home/settings' }
  ]
};

@Component({
    selector: 'app-home',
    templateUrl: './home.page.html',
    styleUrls: ['./home.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class HomePage implements OnInit, OnDestroy {
  private subscription?: Subscription;

  constructor(private toast: ToastController,
              public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  ngOnInit(): void {
    this.subscription = this.data.soldOut.subscribe((plate) => this.onSoldOut(plate));
    this.user.socket?.on('plate:picture', this.onPlatePicture);
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
    this.user.socket?.off('plate:picture', this.onPlatePicture);
  }

  private onPlatePicture = (plateId: number) => GetPlateImagePipe.refresh(plateId, this.user);

  /**
   * Avvisa subito la cassa di ogni piatto esaurito, e il cliente solo di quelli che ha nel carrello
   */
  private async onSoldOut({ id, name }: Plate) {
    const role = this.user.data?.user.role;
    const inCart = (role === 'User' && this.data.currentOrder.plates.some((plate) => plate.id === id));

    if(role !== 'Cashier' && !inCart)
      return;

    const toast = await this.toast.create({
      header: `${this.language.get('Sold out')}: ${name}`,
      message: inCart ? this.language.get('To continue you have to remove what is sold out from the order.') : undefined,
      position: 'top',
      color: 'warning',
      duration: 6000,
      buttons: [ { icon: 'close', role: 'cancel' } ]
    });

    await toast.present();
  }


  get items(): NavigationItem[] {
    const role = this.user.data?.user.role;

    if(role === 'Waiter')
      return this.data.tables.map((table) => ({ label: table.name, icon: 'grid-outline', url: '/home/table/' + table.id, alert: this.data.needsWaiter(table) }));

    // Se la sagra non accetta prenotazioni, le loro pagine non servono
    return (role == undefined) ? [] : ITEMS[role].filter(({ url }) => this.data.settings.bookingsEnabled || !url.endsWith('bookings'));
  }

}
