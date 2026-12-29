import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';
import { DedaloModule } from "../../../custom/dedalo.module";

import { ShoppingCartPageRoutingModule } from './shopping-cart-routing.module';

import { ShoppingCartPage } from './shopping-cart.page';
import { OrderSuccessfulComponent } from './components/order-successful/order-successful.component';


@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    ShoppingCartPageRoutingModule,
    DedaloModule
],
  declarations: [
    ShoppingCartPage,
    OrderSuccessfulComponent
  ]
})
export class ShoppingCartPageModule {}
