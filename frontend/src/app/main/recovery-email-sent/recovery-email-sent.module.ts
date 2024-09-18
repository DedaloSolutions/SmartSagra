import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { RecoveryEmailSentPageRoutingModule } from './recovery-email-sent-routing.module';

import { RecoveryEmailSentPage } from './recovery-email-sent.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    RecoveryEmailSentPageRoutingModule
  ],
  declarations: [RecoveryEmailSentPage]
})
export class RecoveryEmailSentPageModule {}
