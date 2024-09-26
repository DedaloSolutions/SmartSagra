import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';
import { DedaloModule } from 'src/custom/dedalo.module';

import { CashRegisterPageRoutingModule } from './cash-register-routing.module';

import { CashRegisterPage } from './cash-register.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    CashRegisterPageRoutingModule,
    DedaloModule
  ],
  declarations: [CashRegisterPage]
})
export class CashRegisterPageModule {}
