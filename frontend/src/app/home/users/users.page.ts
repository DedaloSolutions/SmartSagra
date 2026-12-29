import { Component, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, IonPopover, ToastController } from '@ionic/angular';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { User } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-users',
    templateUrl: './users.page.html',
    styleUrls: ['./users.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class UsersPage implements OnInit, OnDestroy {
  @ViewChild(IonPopover) protected popover?: IonPopover;

  users: User[] = [];
  q?: string;
  page: number = 0;

  tmpUser?: Partial<Omit<User, 'id'> & { pictureUrl?: string }>;

  constructor(private alert: AlertController,
              private toast: ToastController,
              public language: LanguageService,
              public userService: UserService) { }

  ngOnInit(): void {
    // Carico la lista di utenti
    this.load(true);

    // Aggiungo i listener per gli eventi websocket
    this.userService.socket?.on('user:add', this.onUserAdd);
    this.userService.socket?.on('user:edit', this.onUserEdit);
    this.userService.socket?.on('user:delete', this.onUserDelete);
  }

  ngOnDestroy(): void {
    // Rimuovo i listener per gli eventi websocket
    this.userService.socket?.off('user:add', this.onUserAdd);
    this.userService.socket?.off('user:edit', this.onUserEdit);
    this.userService.socket?.off('user:delete', this.onUserDelete);
  }


  private onUserAdd = (user: User) => {
    // Aggiungo l'utente all'array
    this.users.unshift(user);
  }

  private onUserEdit = (user: User) => {
    // Cerco l'utente nell'array
    const index = this.users.findIndex(({ id }) => id === user.id);

    if(index === -1)
      return;

    // Aggiorno l'utente
    this.users[index] = user;
  }

  private onUserDelete = (userId: number) => {
    // Cerco l'utente nell'array
    const index = this.users.findIndex(({ id }) => id === userId);

    if(index === -1)
      return;

    // Rimuovo l'utente
    this.users.splice(index, 1);
  }


  async load(startOver: boolean = false, event?: { target: { complete: () => void, disabled: boolean } }) {
    try {
      // Se devo iniziare dall'inizio
      if(startOver) {
        // Inizializzo la pagina a 0
        this.page = 0;
      
        // Inizializzo l'array degli utenti
        this.users = [];
      }

      // Ottengo gli utenti
      const users: User[] = await this.userService.api('GET', 'user/list/' + this.page, { query: { ...(this.q == undefined || this.q.trim().length === 0) ? {} : { q: this.q } } });

      // Se ho trovato qualche utente
      if(users.length > 0) {
        // Incremento la pagina corrente
        this.page++;

        // Aggiungo i nuovi utenti
        this.users.push(...users);
      } else
        // Disabilito l'infinite scroll
        if(event != undefined)
          event.target.disabled = true;
    } catch (exception) {
      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    } finally {
      // Termino l'evento, se presente
      event?.target.complete();
    }
  }


  async addUser() {
    // Controllo che l'utente temporaneo sia presente
    if(this.tmpUser == undefined)
      return;

    try {
      // Valido l'utente
      const { name, surname, email, role, pictureUrl } = this.tmpUser;

      // Nome
      if(name == undefined || name.trim().length === 0)
        throw new RestException(400, 'Missing name');

      // Cognome
      if(surname == undefined || surname.trim().length === 0)
        throw new RestException(400, 'Missing surname');

      // Email
      if(email == undefined || email.trim().length === 0)
        throw new RestException(400, 'Missing email');

      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
        throw new RestException(400, 'Invalid email format');

      // Ruolo
      if(role == undefined)
        throw new RestException(400, 'Missing role');

      // Costruisco il body 
      const body = new FormData();
      body.set('name', name);
      body.set('surname', surname);
      body.set('email', email);
      body.set('role', role);

      if(pictureUrl != undefined)
        body.set('picture', await (await fetch(pictureUrl)).blob());

      // Effettuo la richiesta
      const { generatedPassword, ...user }: User & { generatedPassword?: string } = await this.userService.api('POST', 'user', { body });

      // Aggiungo l'utente all'array
      this.users.unshift(user);

      // Elimino l'utente temporaneo
      this.tmpUser = undefined;

      // Se le credenziali non sono state inviate per email, le mostro all'amministratore
      if(generatedPassword != undefined)
        await this.showPassword(user, generatedPassword, 'The email was not sent: give the password to the user yourself');
      else {
        const toast = await this.toast.create({
          message: this.language.get('Credentials sent to') + ' ' + user.email,
          duration: 3000,
          color: 'success'
        });

        await toast.present();
      }
    } catch (exception) {
      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
  }

  private async showPassword(user: Omit<User, 'id'>, password: string, note?: string) {
    const alert = await this.alert.create({
      header: this.language.get('New password generated'),
      subHeader: this.language.get('The new password for the user') + ' ' + user.name + ' ' + user.surname + ' ' + this.language.get('is') + ' ' + password,
      ...(note == undefined ? {} : { message: this.language.get(note) }),
      mode: 'ios',
      // La password non è più recuperabile dopo la chiusura
      backdropDismiss: false,
      buttons: [ { role: 'cancel', text: this.language.get('Ok') } ]
    });

    await alert.present();
  }

  async selectUserRole(event: MouseEvent) {
    // Verifico che il popover sia presente
    if(this.popover == undefined)
      return;

    // Verifico che l'utente temporaneo sia inizializzato
    if(this.tmpUser == undefined)
      return;

    // Apro il popover
    this.popover.present(event);

    // Quando il popover viene chiusto
    this.popover.onDidDismiss().then(
      async ({ data: role }) => {
        // Se non è stato selezionato nessun ruolo
        if(role == undefined)
          // Esco dalla funzione
          return;

        // Aggiorno il valore nell'oggetto
        this.tmpUser!.role = role;
      }
    )
  }


  async updateUser<T extends keyof User>(user: User, propertyKey: T, element: HTMLElement) {
    try {
      // Estrapolo il valore
      const value = element.innerText;

      // Se il valore non è cambiatto
      if(value === user[propertyKey])
        return;

      // Effettuo la richiesta
      await this.userService.api('PATCH', 'user/' + user.id, { body: { [propertyKey]: value } });

      // Aggiorno il valore nell'oggetto
      user[propertyKey] = value as User[T];

      // Se l'utente è anche l'utente loggato
      if(user.id === this.userService.data?.user?.id)
        this.userService.data.user[propertyKey] = value as User[T];
    } catch (exception) {
      // Imposto nuovamente il valore precedente
      element.innerText = user[propertyKey] as any;

      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
  }

  async updateUserPicture(user: User, url: string | null) {
    try {
      // Costruisco il form data
      const body = new FormData();
      
      if(url == null)
        body.set('picture', '');
      else
        body.set('picture', await (await fetch(url)).blob());

      // Effettuo la richiesta
      await this.userService.api('PATCH', 'user/' + user.id, { body });

      // Aggiorno l'url
      UserAvatarComponent.updateUrl(url, user.id);
    } catch (exception) {
      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
  }

  async updateUserRole(user: User, event: MouseEvent) {
    // Verifico che il popover sia presente
    if(this.popover == undefined)
      return;

    // Verifico che non sia l'utente loggato
    if(user.id === this.userService.data?.user.id)
      return;

    // Apro il popover
    this.popover.present(event);

    // Quando il popover viene chiusto
    this.popover.onDidDismiss().then(
      async ({ data: role }) => {
        try {
          // Se non è stato selezionato nessun ruolo
          if(role == undefined)
            // Esco dalla funzione
            return;

          // Se il ruolo selezionato è uguale a quello attuale
          if(role === user.role)
            return;

          // Effettuo la richiesta
          await this.userService.api('PATCH', 'user/' + user.id, { body: { role } });
    
          // Aggiorno il valore nell'oggetto
          user.role = role;
        } catch (exception) {
          // Creo un toast di errore
          const toast = await this.toast.create({
            message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
            duration: 1500,
            color: 'danger'
          });
    
          await toast.present();
        }
      }
    )
  }


  async resetPassword(user: User) {
    const alert = await this.alert.create({
      message: this.language.get('Are you sure to generate a new password for the user') + ' ' + user.name + ' ' + user.surname + '?',
      mode: 'ios',
      buttons: [
        {
          role: 'cancel',
          text: this.language.get('No')
        },
        {
          role: 'confirm',
          text: this.language.get('Yes')
        }
      ]
    });

    alert.onDidDismiss().then(
      async ({ role }) => {
        // Verifico che sia confermata la generazione
        if(role !== 'confirm')
          return;

        try {
          // Genero una nuova password casuale di dodici caratteri
          const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
          let newPassword = '';

          for(const value of crypto.getRandomValues(new Uint32Array(12)))
            newPassword += characters.charAt(value % characters.length);
          

          // Effettuo la richiesta
          await this.userService.api('PATCH', 'user/' + user.id + '/password', { body: { newPassword } });


          // Mostro un alert con la nuova password
          await this.showPassword(user, newPassword);
        } catch (exception) {
          // Creo un toast di errore
          const toast = await this.toast.create({
            message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
            duration: 1500,
            color: 'danger'
          });

          await toast.present();
        }
      }
    )

    await alert.present();
  }

  async deleteUser(user: User) {
    const alert = await this.alert.create({
      header: this.language.get('Are you sure to delete the user') + ' ' + user.name + ' ' + user.surname + '?',
      mode: 'ios',
      buttons: [
        {
          role: 'cancel',
          text: this.language.get('No')
        },
        {
          role: 'confirm',
          text: this.language.get('Yes')
        }
      ]
    });

    alert.onDidDismiss().then(
      async ({ role }) => {
        // Verifico che sia confermata l'eliminazione
        if(role !== 'confirm')
          return;

        try {
          // Effettuo la richiesta
          await this.userService.api('DELETE', 'user/' + user.id);

          // Ottengo l'indice dell'utente nell'array
          const index = this.users.findIndex(({ id }) => user.id === id);

          // Se l'ho trovato, rimuovo l'utente
          if(index !== -1)
            this.users.splice(index, 1);
        } catch (exception) {
          // Creo un toast di errore
          const toast = await this.toast.create({
            message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
            duration: 1500,
            color: 'danger'
          });

          await toast.present();
        }
      }
    )

    await alert.present();
  }

}
