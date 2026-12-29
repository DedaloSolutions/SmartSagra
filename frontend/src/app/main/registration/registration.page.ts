import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { User } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-registration',
    templateUrl: './registration.page.html',
    styleUrls: ['./registration.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class RegistrationPage {
  data: Partial<User> = {};
  errors: Partial<User> = {};
  
  loading: boolean = false;

  constructor(private router: Router,
              public language: LanguageService,
              private user: UserService) { }

  ionViewWillEnter() {
    // Ripulisco il form
    this.data = {};
    this.errors = {};
  }


  onKeyDown(event: KeyboardEvent) {
    if(event.key !== 'Enter')
      return;

    this.submit();
  }

  validate(field?: keyof typeof this.data) {
    // Nome
    if(field === undefined || field === 'name') {
      // Elimino l'errore
      delete this.errors.name;

      if(this.data.name == undefined || this.data.name.trim().length === 0) {
        this.errors.name = this.language.get('Insert the name');
        return false;
      }
    }

    // Cognome
    if(field === undefined || field === 'surname') {
      // Elimino l'errore
      delete this.errors.surname;

      if(this.data.surname == undefined || this.data.surname.trim().length === 0) {
        this.errors.surname = this.language.get('Insert the surname');
        return false;
      }
    }

    // Email
    if(field === undefined || field === 'email') {
      // Elimino l'errore
      delete this.errors.email;

      if(this.data.email == undefined || this.data.email.trim().length === 0) {
        this.errors.email = this.language.get('Insert the email');
        return false;
      }

      if(!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(this.data.email)) {
        this.errors.email = this.language.get('Invalid email');
        return false;
      }
    }
    
    // Restituisco true
    return true;
  }

  submit = async (): Promise<void> => {
    // Valido il form
    if(this.loading || !this.validate())
      return;

    this.loading = true;

    try {
      // Eseguo la richiesta
      await this.user.api('POST', 'user', { body: this.data });

      // Ripulisco il form
      this.ionViewWillEnter();

      // Navigo alla pagina di conferma
      await this.router.navigate(['successful-registration']);
    } catch (exception) {
      // Rimuovo gli errori
      this.errors = {};

      // Verifico la presenza di un'errore dalla richiesta
      if(exception instanceof RestException) {
        switch(exception.field) {
          case 'name':
            this.errors.name = this.language.get(exception.message);
            return;

          case 'surname':
            this.errors.surname = this.language.get(exception.message);
            return;

          case 'email':
            this.errors.email = this.language.get(exception.message);
            return;

          default:
            this.errors.name = '';
            this.errors.surname = '';
            this.errors.email = this.language.get(exception.message);
            return;
        }
      }

      // Inserisco un'errore generico
      this.errors.name = '';
      this.errors.surname = '';
      this.errors.email = this.language.get('Unknown error, retry again later');
    } finally {
      this.loading = false;
    }
  }
}
