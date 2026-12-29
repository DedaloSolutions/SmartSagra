import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-login',
    templateUrl: './login.page.html',
    styleUrls: ['./login.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class LoginPage {
  credentials: { email: string, password: string } = { email: '', password: '' }
  errors: { email?: string, password?: string } = {}

  constructor(public language: LanguageService,
              private user: UserService) { }

  ionViewWillEnter() {
    // Ripulisco le credenziali
    this.credentials = {
      email: '',
      password: ''
    }

    // Ripulisco gli errori
    this.errors = {};
  }

  onKeyDown(event: KeyboardEvent) {
    if(event.key !== 'Enter')
      return;

    this.submit();
  }

  validate(field?: keyof typeof this.credentials): boolean {
    // Email
    if(field === undefined || field === 'email') {
      // Elimino l'errore
      delete this.errors.email;

      if(this.credentials.email == undefined || this.credentials.email.trim().length === 0) {
        this.errors.email = this.language.get('Insert the email');
        return false;
      }

      if(!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(this.credentials.email)) {
        this.errors.email = this.language.get('Invalid email');
        return false;
      }
    }
    
    // Password
    if(field === undefined || field === 'password') {
      // Elimino l'errore
      delete this.errors.password;

      if(this.credentials.password == undefined || this.credentials.password.trim().length === 0) {
        this.errors.password = this.language.get('Insert the password');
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
      await this.user.loginByCredentials({
        email: this.credentials.email,
        password: this.credentials.password
      });

      // Ripulisco il form
      this.ionViewWillEnter();
    } catch (exception) {
      // Rimuovo gli errori
      this.errors = {};

      // Verifico la presenza di un'errore dalla richiesta
      if(exception instanceof RestException) {
        // Se l'errore è sulla password scaduta
        if(exception.message === 'Password expired') {
          // TODO
        }

        switch(exception.field) {
          case 'email':
            this.errors.email = this.language.get(exception.message);
            return;

          case 'password':
            this.errors.password = this.language.get(exception.message);
            return;

          case 'newPassword':
            // TODO
            return;

          default:
            this.errors.email = '';
            this.errors.password = this.language.get(exception.message);
            return;
        }
      }

      // Inserisco un'errore generico
      this.errors.email = '';
      this.errors.password = this.language.get('Unknown error, retry again later');
    }
  }
}
