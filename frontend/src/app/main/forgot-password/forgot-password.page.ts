import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-forgot-password',
    templateUrl: './forgot-password.page.html',
    styleUrls: ['./forgot-password.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ForgotPasswordPage {
  email: string = '';
  error?: string;

  constructor(private router: Router,
              public language: LanguageService,
              private user: UserService) { }

  ionViewWillEnter() {
    // Resetto la pagina
    this.email = '';
    delete this.error;
  }


  onKeyDown(event: KeyboardEvent) {
    if(event.key !== 'Enter')
      return;

    this.submit();
  }

  validate() {
    // Valido il form
    delete this.error;

    // Email
    if(this.email == undefined || this.email.trim().length === 0) {
      this.error = this.language.get('Insert the email');
      return false;
    }

    if(!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(this.email)) {
      this.error = this.language.get('Invalid email');
      return false;
    }

    // Restituisco true
    return true;
  }

  submit = async (): Promise<void> => {
    if(!this.validate())
      return;

    try {
      // Effettuo la richiesta
      await this.user.api('POST', 'user/recover-password', { body: { email: this.email } });

      // Ripulisco il form
      this.ionViewWillEnter();

      // Navigo alla pagina successiva
      this.router.navigate(['recovery-email-sent']);
    } catch (exception) {
      // Rimuovo l'errore
      delete this.error;

      // Verifico la presenza di un'errore specifico dalla richiesta
      if(exception instanceof RestException)
        this.error = this.language.get(exception.message);
      else
        // Inserisco un'errore generico
        this.error = this.language.get('Unknown error, retry again later');
    }
  }

}
