import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { HomePage } from './home.page';
import { LoggedGuard } from 'src/guards';

const routes: Routes = [
  {
    path: '',
    component: HomePage,
    children: [
      {
        path: 'profile',
        loadChildren: () => import('./profile/profile.module').then( m => m.ProfilePageModule)
      },
      {
        path: 'change-password',
        loadChildren: () => import('./change-password/change-password.module').then( m => m.ChangePasswordPageModule)
      },
      {
        path: '',
        loadChildren: () => import('./main/main.module').then( m => m.MainPageModule),
        canActivate: [ LoggedGuard('User') ]
      },
      {
        path: 'shopping-cart',
        loadChildren: () => import('./shopping-cart/shopping-cart.module').then( m => m.ShoppingCartPageModule),
        canActivate: [ LoggedGuard('User') ]
      },
      {
        path: 'previous-orders',
        loadChildren: () => import('./previous-orders/previous-orders.module').then( m => m.PreviousOrdersPageModule),
        canActivate: [ LoggedGuard('User') ]
      },
      {
        path: 'bookings',
        loadChildren: () => import('./bookings/bookings.module').then( m => m.BookingsPageModule),
        canActivate: [ LoggedGuard('User') ]
      },
      {
        path: 'manage-bookings',
        loadChildren: () => import('./manage-bookings/manage-bookings.module').then( m => m.ManageBookingsPageModule),
        canActivate: [ LoggedGuard('Receptionist', 'Administrator') ]
      },
      {
        path: 'table/:id',
        loadChildren: () => import('./table/table.module').then( m => m.TablePageModule),
        canActivate: [ LoggedGuard('Waiter', 'Receptionist', 'Administrator') ]
      },
      {
        path: 'tables',
        loadChildren: () => import('./tables/tables.module').then( m => m.TablesPageModule),
        canActivate: [ LoggedGuard('Receptionist', 'Administrator') ]
      },
      {
        path: 'cash-register',
        loadChildren: () => import('./cash-register/cash-register.module').then( m => m.CashRegisterPageModule),
        canActivate: [ LoggedGuard('Cashier', 'Administrator') ]
      },
      {
        path: 'menu',
        loadChildren: () => import('./menu/menu.module').then( m => m.MenuPageModule),
        canActivate: [ LoggedGuard('Administrator') ]
      },
      {
        path: 'payments',
        loadChildren: () => import('./payments/payments.module').then( m => m.PaymentsPageModule),
        canActivate: [ LoggedGuard('Cashier', 'Administrator') ]
      },
      {
        path: 'kitchen',
        loadChildren: () => import('./kitchen/kitchen.module').then( m => m.KitchenPageModule),
        canActivate: [ LoggedGuard('Cook', 'Administrator') ]
      },
      {
        path: 'report',
        loadChildren: () => import('./report/report.module').then( m => m.ReportPageModule),
        canActivate: [ LoggedGuard('Administrator') ]
      },
      {
        path: 'settings',
        loadChildren: () => import('./settings/settings.module').then( m => m.SettingsPageModule),
        canActivate: [ LoggedGuard('Administrator') ]
      },
      {
        path: 'users',
        loadChildren: () => import('./users/users.module').then( m => m.UsersPageModule),
        canActivate: [ LoggedGuard('Administrator') ]
      },
    ]
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class HomePageRoutingModule {}
