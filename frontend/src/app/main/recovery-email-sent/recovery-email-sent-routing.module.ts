import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { RecoveryEmailSentPage } from './recovery-email-sent.page';

const routes: Routes = [
  {
    path: '',
    component: RecoveryEmailSentPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class RecoveryEmailSentPageRoutingModule {}
