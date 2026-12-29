import { Component, ChangeDetectionStrategy } from '@angular/core';
import { DataService, LanguageService, UserService } from 'src/providers';

interface NavigationItem {
  label: string,
  short?: string, // Nome per le barre strette di telefono e tablet
  icon: string,
  url: string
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
export class HomePage {

  constructor(public language: LanguageService,
              public user: UserService,
              public data: DataService) { }


  get items(): NavigationItem[] {
    const role = this.user.data?.user.role;

    if(role === 'Waiter')
      return this.data.tables.map(({ id, name }) => ({ label: name, icon: 'grid-outline', url: '/home/table/' + id }));

    return (role == undefined) ? [] : ITEMS[role];
  }

}
