import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { LanguageService, RestException, UserService } from 'src/providers';

interface User {
  name?: string,
  surname?: string,
  email?: string,
  pictureUrl: string | null
}

@Component({
    selector: 'app-profile',
    templateUrl: './profile.page.html',
    styleUrls: ['./profile.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ProfilePage {
  edit: boolean = false;

  data: User = { pictureUrl: null };
  backup: User = { pictureUrl: null };
  errors: { [K in keyof User]?: string } = {};

  constructor(private toast: ToastController,
              public language: LanguageService,
              public user: UserService) { }
  
  async ionViewWillEnter() {
    // Ripulisco il form
    const { name, surname, email } = this.user.data?.user || {};

    this.data = { name, surname, email, pictureUrl: await UserAvatarComponent.getUrl(this.user, this.user.data!.user.id) };
    this.errors = {};
  }


  toggleEdit(reverse: boolean = true) {
    // Aggiorno il valore di edit
    this.edit = !this.edit;

    // Se il nuovo valore è modalità visualizzazione
    if(this.edit)
      this.backup = JSON.parse(JSON.stringify(this.data));
    else
      if(reverse)
        this.data = JSON.parse(JSON.stringify(this.backup));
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
    if(!this.validate())
      return;

    try {
      // Dichiaro il form data
      const body = new FormData();
      body.set('name', this.data.name!);
      body.set('surname', this.data.surname!);
      body.set('email', this.data.email!);
      
      // Se è presente un blob temporaneo, significa che un'immagine è stata caricata
      if(this.data.pictureUrl != undefined)
        // Imposto l'immagine
        body.set('picture', await (await fetch(this.data.pictureUrl)).blob());
      else
        // Altrimenti, se è presente l'url di default nell'url temporaneo
        if(this.data.pictureUrl === null)
          body.set('picture', '');

      try {
        // Effettuo la richiesta
        await this.user.api('PATCH', 'user', { body });
      } catch (exception) {
        // Creo un toast di errore
        const toast = await this.toast.create({
          message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
          duration: 1500,
          color: 'danger'
        });
  
        await toast.present();

        // Esco dalla funzione
        return;
      }

      // Aggiorno l'immagine profilo
      UserAvatarComponent.updateUrl(this.data.pictureUrl, this.user.data!.user.id);

      // Mostro un messaggio di conferma
      const toast = await this.toast.create({
        message: this.language.get('Profile edited successfully'),
        duration: 1500,
        color: 'success'
      });

      await toast.present();

      // Esco dalla modalità modifica
      this.toggleEdit(false);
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
    }
  }

}
