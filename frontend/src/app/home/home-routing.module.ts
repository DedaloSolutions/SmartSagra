import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { HomePage } from './home.page';

const routes: Routes = [
  {
    path: '',
    component: HomePage,
    children: [
      {
        path: '',
        loadChildren: () => import('./main/main.module').then( m => m.MainPageModule)
      },
      {
        path: 'profile',
        loadChildren: () => import('./profile/profile.module').then( m => m.ProfilePageModule)
      },
      {
        path: 'shopping-cart',
        loadChildren: () => import('./shopping-cart/shopping-cart.module').then( m => m.ShoppingCartPageModule)
      },
      {
        path: 'previous-orders',
        loadChildren: () => import('./previous-orders/previous-orders.module').then( m => m.PreviousOrdersPageModule)
      },
      {
        path: 'table',
        loadChildren: () => import('./table/table.module').then( m => m.TablePageModule)
      },
      {
        path: 'tables',
        loadChildren: () => import('./tables/tables.module').then( m => m.TablesPageModule)
      },
      {
        path: 'cash-register',
        loadChildren: () => import('./cash-register/cash-register.module').then( m => m.CashRegisterPageModule)
      },
    ]
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class HomePageRoutingModule {}
