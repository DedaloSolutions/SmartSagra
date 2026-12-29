import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-change-password',
    templateUrl: './change-password.page.html',
    styleUrls: ['../profile/profile.page.scss', './change-password.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ChangePasswordPage {
  data: { currentPassword: string, newPassword: string, confirm: string } = { currentPassword: '', newPassword: '', confirm: '' };
  errors: { currentPassword?: string, newPassword?: string, confirm?: string } = {};

  constructor(private router: Router,
              private toast: ToastController,
              public language: LanguageService,
              public user: UserService) { }

  ionViewWillEnter() {
    // Resetto la pagina
    this.data = { currentPassword: '', newPassword: '', confirm: '' };
    this.errors = {};
  }


  onKeyDown(event: KeyboardEvent) {
    if(event.key !== 'Enter')
      return;

    this.submit();
  }

  validate(field?: keyof typeof this.data): boolean {
    // Password attuale
    if(field === undefined || field === 'currentPassword') {
      delete this.errors.currentPassword;

      if(this.data.currentPassword.length === 0) {
        this.errors.currentPassword = this.language.get('Insert the current password');
        return false;
      }
    }

    // Nuova password
    if(field === undefined || field === 'newPassword') {
      delete this.errors.newPassword;

      if(this.data.newPassword.length === 0) {
        this.errors.newPassword = this.language.get('Insert the new password');
        return false;
      }
    }

    // Conferma
    if(field === undefined || field === 'confirm') {
      delete this.errors.confirm;

      if(this.data.confirm !== this.data.newPassword) {
        this.errors.confirm = this.language.get('The passwords do not match');
        return false;
      }
    }

    // Restituisco true
    return true;
  }

  submit = async (): Promise<void> => {
    // Valido il form
    if(!this.validate())
      return;

    try {
      // Effettuo la richiesta
      await this.user.api('PATCH', 'user/password', { body: { currentPassword: this.data.currentPassword, newPassword: this.data.newPassword } });

      // Ripulisco il form
      this.ionViewWillEnter();

      // Mostro un messaggio di conferma
      const toast = await this.toast.create({
        message: this.language.get('Password changed successfully'),
        duration: 1500,
        color: 'success'
      });

      await toast.present();

      // Torno alla pagina iniziale
      await this.router.navigateByUrl(this.user.homePage);
    } catch (exception) {
      // Rimuovo gli errori
      this.errors = {};

      const message = this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later');

      if(exception instanceof RestException && exception.field === 'currentPassword')
        this.errors.currentPassword = message;
      else
        this.errors.newPassword = message;
    }
  }

}
