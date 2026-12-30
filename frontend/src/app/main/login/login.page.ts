import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { LanguageService, RestException, UserService } from 'src/providers';
import { inBrowser, sharedByTabs } from 'src/providers/user/connection';

@Component({
    selector: 'app-login',
    templateUrl: './login.page.html',
    styleUrls: ['./login.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class LoginPage implements OnInit {
  credentials: { email: string, password: string, newPassword: string } = { email: '', password: '', newPassword: '' }
  errors: { email?: string, password?: string, newPassword?: string } = {}

  // Indica se la password è scaduta e va sostituita per accedere
  expired: boolean = false;

  loading: boolean = false;

  // Accessi rapidi, forniti dal server solo in modalità demo
  accounts: Array<{ role: string, email: string, password: string }> = [];

  // Demo senza server, su GitHub Pages
  readonly inBrowser: boolean = inBrowser;
  readonly sharedByTabs: boolean = sharedByTabs;

  // Scelta del server, solo nell'app installata
  choosingServer: boolean = false;
  server: string = '';
  serverError?: string;

  constructor(public language: LanguageService,
              public user: UserService) { }

  async ngOnInit() {
    if(this.user.hasServer)
      await this.loadAccounts();
    else
      this.changeServer();
  }

  private async loadAccounts() {
    this.accounts = (await this.user.api('GET', 'demo', { reject: false }))?.accounts ?? [];
  }

  ionViewWillEnter() {
    // Ripulisco le credenziali
    this.credentials = {
      email: '',
      password: '',
      newPassword: ''
    }

    this.expired = false;

    // Ripulisco gli errori
    this.errors = {};
  }

  changeServer() {
    this.server = this.user.serverAddress;
    this.serverError = undefined;
    this.choosingServer = true;
  }

  async connect() {
    if(this.loading || this.server.trim().length === 0)
      return;

    this.loading = true;
    this.serverError = undefined;

    try {
      await this.user.setServer(this.server);
      await this.loadAccounts();
      this.choosingServer = false;
    } catch (exception) {
      this.serverError = (exception instanceof Error) ? exception.message : 'Unknown error, retry again later';
    } finally {
      this.loading = false;
    }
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

    // Nuova password
    if(this.expired && (field === undefined || field === 'newPassword')) {
      // Elimino l'errore
      delete this.errors.newPassword;

      if(this.credentials.newPassword.length === 0) {
        this.errors.newPassword = this.language.get('Insert the new password');
        return false;
      }
    }

    // Restituisco true
    return true;
  }

  /**
   * Entra con un utente della demo
   */
  enter({ email, password }: { email: string, password: string }) {
    this.credentials = { email, password, newPassword: '' };
    this.expired = false;
    this.submit();
  }

  submit = async (): Promise<void> => {
    // Valido il form
    if(this.loading || !this.validate())
      return;

    this.loading = true;

    try {
      // Effettuo la richiesta
      await this.user.loginByCredentials({
        email: this.credentials.email,
        password: this.credentials.password,
        ...(this.expired ? { newPassword: this.credentials.newPassword } : {})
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
          // Chiedo la nuova password
          this.expired = true;
          return;
        }

        switch(exception.field) {
          case 'email':
            this.errors.email = this.language.get(exception.message);
            return;

          case 'password':
            this.errors.password = this.language.get(exception.message);
            return;

          case 'newPassword':
            this.errors.newPassword = this.language.get(exception.message);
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
    } finally {
      this.loading = false;
    }
  }
}
