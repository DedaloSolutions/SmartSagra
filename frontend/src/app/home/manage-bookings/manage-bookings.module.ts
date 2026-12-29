import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';
import { DedaloModule } from 'src/custom/dedalo.module';

import { ManageBookingsPageRoutingModule } from './manage-bookings-routing.module';

import { ManageBookingsPage } from './manage-bookings.page';
import { AddBookingComponent } from './components/add-booking/add-booking.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    DedaloModule,
    ManageBookingsPageRoutingModule
  ],
  declarations: [ManageBookingsPage, AddBookingComponent]
})
export class ManageBookingsPageModule {}
