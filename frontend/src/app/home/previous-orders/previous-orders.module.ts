import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';
import { DedaloModule } from 'src/custom/dedalo.module';

import { PreviousOrdersPageRoutingModule } from './previous-orders-routing.module';

import { PreviousOrdersPage } from './previous-orders.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    PreviousOrdersPageRoutingModule,
    DedaloModule
  ],
  declarations: [PreviousOrdersPage]
})
export class PreviousOrdersPageModule {}
