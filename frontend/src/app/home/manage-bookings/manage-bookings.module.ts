import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';
import { DedaloModule } from 'src/custom/dedalo.module';

import { ManageBookingsPageRoutingModule } from './manage-bookings-routing.module';

import { ManageBookingsPage } from './manage-bookings.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    DedaloModule,
    ManageBookingsPageRoutingModule
  ],
  declarations: [ManageBookingsPage]
})
export class ManageBookingsPageModule {}
