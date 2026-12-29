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
  data: User = { pictureUrl: null };
  errors: { [K in keyof User]?: string } = {};
  saving: boolean = false;

  constructor(private toast: ToastController,
              public language: LanguageService,
              public user: UserService) { }
  
  async ionViewWillEnter() {
    // Ripulisco il form
    const { name, surname, email } = this.user.data?.user || {};

    this.data = { name, surname, email, pictureUrl: await UserAvatarComponent.getUrl(this.user, this.user.data!.user.id) };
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
    if(!this.validate())
      return;

    this.saving = true;

    try {
      // Dichiaro il form data
      const body = new FormData();
      body.set('name', this.data.name!);
      body.set('surname', this.data.surname!);
      body.set('email', this.data.email!);

      // Un valore vuoto rimuove l'immagine attuale
      body.set('picture', (this.data.pictureUrl == undefined) ? '' : await (await fetch(this.data.pictureUrl)).blob());

      // Effettuo la richiesta
      const { name, surname, email } = await this.user.api('PATCH', 'user', { body });

      // Aggiorno i dati e l'immagine mostrati nel menu
      this.user.data!.user = { ...this.user.data!.user, name, surname, email };
      UserAvatarComponent.updateUrl(this.data.pictureUrl, this.user.data!.user.id);

      await this.showMessage('Profile edited successfully', 'success');
    } catch (exception) {
      // Se l'errore riguarda un campo, lo mostro sotto di esso
      if(exception instanceof RestException && (exception.field === 'name' || exception.field === 'surname' || exception.field === 'email'))
        this.errors = { [exception.field]: this.language.get(exception.message) };
      else
        await this.showMessage((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later', 'danger');
    } finally {
      this.saving = false;
    }
  }

  private async showMessage(message: string, color: string) {
    const toast = await this.toast.create({ message: this.language.get(message), duration: 1500, color });

    await toast.present();
  }

}
