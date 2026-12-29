import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';
import { DedaloModule } from 'src/custom/dedalo.module';

import { CashRegisterPageRoutingModule } from './cash-register-routing.module';

import { CashRegisterPage } from './cash-register.page';
import { OrderSuccessfulComponent } from './components/order-successful/order-successful.component';
import { PlateDetailsComponent } from './components/plate-details/plate-details.component';
import { FillPipe } from './pipes/fill/fill.pipe';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    CashRegisterPageRoutingModule,
    DedaloModule
  ],
  declarations: [
    CashRegisterPage,
    OrderSuccessfulComponent,
    PlateDetailsComponent,
    FillPipe
  ]
})
export class CashRegisterPageModule {}
