import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-reset-password',
    templateUrl: './reset-password.page.html',
    styleUrls: ['./reset-password.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ResetPasswordPage {
  private token: string = '';

  // Undefined finché il link non è stato verificato
  valid?: boolean;

  data: { newPassword: string, confirm: string } = { newPassword: '', confirm: '' };
  errors: { newPassword?: string, confirm?: string } = {};

  constructor(private route: ActivatedRoute,
              private router: Router,
              private toast: ToastController,
              public language: LanguageService,
              private user: UserService) { }

  async ionViewWillEnter() {
    // Resetto la pagina
    this.data = { newPassword: '', confirm: '' };
    this.errors = {};
    this.valid = undefined;

    // Ottengo il token dal link
    this.token = this.route.snapshot.queryParamMap.get('token') || '';

    try {
      // Controllo che il link sia ancora valido
      this.valid = await this.user.api<boolean>('POST', 'user/check-recover', { body: { token: this.token } });
    } catch (exception) {
      // Se la verifica non riesce mostro comunque il form: il token viene controllato di nuovo al salvataggio
      this.valid = true;
      this.errors.confirm = this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later');
    }
  }


  onKeyDown(event: KeyboardEvent) {
    if(event.key !== 'Enter')
      return;

    this.submit();
  }

  validate(field?: keyof typeof this.data): boolean {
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
    if(!this.validate())
      return;

    try {
      // Effettuo la richiesta
      await this.user.api('POST', 'user/reset-password', { body: { token: this.token, newPassword: this.data.newPassword } });

      // Mostro un messaggio di conferma
      const toast = await this.toast.create({
        message: this.language.get('Password changed successfully, sign in again'),
        duration: 3000,
        color: 'success'
      });

      await toast.present();

      // Il server ha chiuso tutte le sessioni, compresa quella eventualmente aperta in questo browser
      await this.user.clearSession();
      await this.router.navigateByUrl('/login');
    } catch (exception) {
      // Rimuovo gli errori
      this.errors = {};

      if(exception instanceof RestException) {
        // Se il link è scaduto nel frattempo
        if(exception.field === 'token') {
          this.valid = false;
          return;
        }

        this.errors.newPassword = this.language.get(exception.message);
        return;
      }

      // Inserisco un'errore generico
      this.errors.newPassword = this.language.get('Unknown error, retry again later');
    }
  }

}
