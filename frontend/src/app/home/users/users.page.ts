import { Component, OnInit } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';
import { User } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
  selector: 'app-users',
  templateUrl: './users.page.html',
  styleUrls: ['./users.page.scss'],
})
export class UsersPage {
  users: User[] = [];
  editable: Array<{[K in keyof User]?: boolean}> = [];

  constructor(private alert: AlertController,
              private toast: ToastController,
              public language: LanguageService,
              private user: UserService) { }

  async ionViewWillEnter() {
    this.users = await this.user.api('GET', 'user/list');
    this.editable = this.users.map(() => ({}));
  }


  async updateUser<T extends keyof User>(user: User, propertyKey: T, element: HTMLElement) {
    try {
      // Estrapolo il valore
      const value = element.innerText;

      // Effettuo la richiesta
      await this.user.api('PATCH', 'user/' + user.id, { body: { [propertyKey]: value } });

      // Aggiorno il valore nell'oggetto
      user[propertyKey] = value as User[T];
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

  resetPassword(user: User) {
    
  }

  async deleteUser(user: User) {
    const alert = await this.alert.create({
      header: this.language.get('Are you sure to delete the user') + ' ' + user.name + ' ' + user.surname + '?',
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
          await this.user.api('DELETE', 'user/' + user.id);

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
