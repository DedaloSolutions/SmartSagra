import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { MainPage } from './main.page';

const routes: Routes = [
  {
    path: '',
    component: MainPage,
    children: [
      {
        path: 'login',
        loadChildren: () => import('../main/login/login.module').then( m => m.LoginPageModule)
      },
      {
        path: 'registration',
        loadChildren: () => import('./registration/registration.module').then( m => m.RegistrationPageModule)
      },
      {
        path: 'successful-registration',
        loadChildren: () => import('./successful-registration/successful-registration.module').then( m => m.SuccessfulRegistrationPageModule)
      },
      {
        path: 'forgot-password',
        loadChildren: () => import('../main/forgot-password/forgot-password.module').then( m => m.ForgotPasswordPageModule)
      },
      {
        path: 'recovery-email-sent',
        loadChildren: () => import('../main/recovery-email-sent/recovery-email-sent.module').then( m => m.RecoveryEmailSentPageModule)
      },
      {
        path: 'reset-password',
        loadChildren: () => import('./reset-password/reset-password.module').then( m => m.ResetPasswordPageModule)
      }
    ]
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MainPageRoutingModule {}
