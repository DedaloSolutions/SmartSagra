import { Component, OnInit, ViewChild } from '@angular/core';
import { AlertController, IonPopover, ToastController } from '@ionic/angular';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { User } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
  selector: 'app-users',
  templateUrl: './users.page.html',
  styleUrls: ['./users.page.scss'],
})
export class UsersPage {
  @ViewChild(IonPopover) protected popover?: IonPopover;

  users: User[] = [];
  editable: Array<{[K in keyof User]?: boolean}> = [];

  constructor(private alert: AlertController,
              private toast: ToastController,
              public language: LanguageService,
              public userService: UserService) { }

  async ionViewWillEnter() {
    this.users = await this.userService.api('GET', 'user/list');
    this.editable = this.users.map(() => ({}));
  }


  async updateUser<T extends keyof User>(user: User, propertyKey: T, element: HTMLElement) {
    try {
      // Estrapolo il valore
      const value = element.innerText;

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
          // Genero una nuova password casuale di otto caratteri
          const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
          let newPassword = '';

          for (let i=0; i<8; i++) 
            newPassword += characters.charAt(Math.floor(Math.random() * characters.length));
          

          // Effettuo la richiesta
          await this.userService.api('PATCH', 'user/' + user.id + '/password', { body: { newPassword } });


          // Mostro un alert con la nuova password
          const alert = await this.alert.create({
            header: this.language.get('New password generated'),
            subHeader: this.language.get('The new password for the user') + ' ' + user.name + ' ' + user.surname + ' ' + this.language.get('is'),
            message: newPassword,
            mode: 'ios'
          });

          await alert.present();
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
