import { Component, Input, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { User } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

/**
 * Scheda per aggiungere o modificare un altro utente: il proprio si modifica dal profilo. Si chiude con il ruolo 'add', 'edit' o 'delete' e l'utente
 */
@Component({
    selector: 'app-user-form',
    templateUrl: './user-form.component.html',
    styleUrls: ['./user-form.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: 'sheet-content' },
    standalone: false
})
export class UserFormComponent implements OnInit, OnDestroy {
  @Input() user?: User;

  data: Partial<Omit<User, 'id'>> = {};
  errors: { [K in keyof Omit<User, 'id'>]?: string } = {};
  roles: Array<User['role']> = [ 'Cashier', 'Receptionist', 'Waiter', 'Cook' ];

  pictureUrl: string | null = null;
  pictureChanged: boolean = false;
  saving: boolean = false;
  private closed: boolean = false;
  private pictureShared: boolean = false;

  constructor(private alert: AlertController,
              private toast: ToastController,
              private userService: UserService,
              public modalCtrl: ModalController,
              public language: LanguageService) { }

  async ngOnInit(): Promise<void> {
    if(this.user == undefined)
      return;

    // Modifico una copia, così la chiusura senza salvare non cambia l'utente
    const { id, name, surname, email, role } = this.user;
    this.data = { name, surname, email, role };

    // Conservo anche un ruolo che non può essere assegnato, come quello dell'amministratore
    if(!this.roles.includes(role))
      this.roles = [ role, ...this.roles ];

    const url = await UserAvatarComponent.getUrl(this.userService, id);

    if(url == undefined)
      return;

    // Uso una copia, perché scegliere un'altra immagine revoca l'url di quella mostrata nell'elenco
    const copy = URL.createObjectURL(await (await fetch(url)).blob());

    if(this.pictureChanged || this.closed)
      URL.revokeObjectURL(copy);
    else
      this.pictureUrl = copy;
  }

  ngOnDestroy(): void {
    this.closed = true;

    // Dopo il salvataggio l'immagine nuova è usata dall'elenco
    if(this.pictureUrl != undefined && !this.pictureShared)
      URL.revokeObjectURL(this.pictureUrl);
  }


  private validate(): boolean {
    const { name, surname, email, role } = this.data;

    this.errors = {};

    if(name == undefined || name.trim().length === 0)
      this.errors.name = this.language.get('Missing name');

    if(surname == undefined || surname.trim().length === 0)
      this.errors.surname = this.language.get('Missing surname');

    if(email == undefined || email.trim().length === 0)
      this.errors.email = this.language.get('Missing email');
    else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      this.errors.email = this.language.get('Invalid email format');

    if(role == undefined)
      this.errors.role = this.language.get('Missing role');

    return Object.keys(this.errors).length === 0;
  }

  async save() {
    if(this.saving || !this.validate())
      return;

    this.saving = true;

    try {
      const { name, surname, email, role } = this.data;

      // Costruisco il body
      const body = new FormData();
      body.set('name', name!.trim());
      body.set('surname', surname!.trim());
      body.set('email', email!.trim());

      if(role !== this.user?.role)
        body.set('role', role!);

      // Un valore vuoto rimuove l'immagine attuale
      if(this.pictureChanged && (this.user != undefined || this.pictureUrl != undefined))
        body.set('picture', (this.pictureUrl == undefined) ? '' : await (await fetch(this.pictureUrl)).blob());

      if(this.user == undefined)
        await this.add(body);
      else
        await this.edit(this.user, body);
    } catch (exception) {
      // Se l'errore riguarda un campo, lo mostro sotto di esso
      if(exception instanceof RestException && (exception.field === 'name' || exception.field === 'surname' || exception.field === 'email' || exception.field === 'role'))
        this.errors = { [exception.field]: this.language.get(exception.message) };
      else
        await this.showError(exception);
    } finally {
      this.saving = false;
    }
  }

  private async add(body: FormData) {
    const { generatedPassword, ...user }: User & { generatedPassword?: string } = await this.userService.api('POST', 'user', { body });

    await this.modalCtrl.dismiss(user, 'add');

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
  }

  private async edit({ id }: User, body: FormData) {
    const { name, surname, email, role }: User = await this.userService.api('PATCH', 'user/' + id, { body });
    const user: User = { id, name, surname, email, role };

    if(this.pictureChanged) {
      this.pictureShared = true;
      UserAvatarComponent.updateUrl(this.pictureUrl, id);
    }

    await this.modalCtrl.dismiss(user, 'edit');
  }


  async resetPassword(user: User) {
    if(!await this.confirm(this.language.get('Are you sure to generate a new password for the user') + ' ' + user.name + ' ' + user.surname + '?'))
      return;

    try {
      const newPassword = this.generatePassword();

      await this.userService.api('PATCH', 'user/' + user.id + '/password', { body: { newPassword } });
      await this.showPassword(user, newPassword);
    } catch (exception) {
      await this.showError(exception);
    }
  }

  /**
   * Genera una password casuale di dodici caratteri, con almeno un carattere di ogni tipo richiesto
   */
  private generatePassword(): string {
    const types = [ 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '!?#*-_' ];
    const values = crypto.getRandomValues(new Uint32Array(24));

    const characters = Array.from({ length: 12 }, (_, i) => {
      const source = types[i] ?? types.join('');

      return source.charAt(values[i] % source.length);
    });

    // Mescolo i caratteri, per non lasciare quelli obbligatori sempre all'inizio
    for(let i = characters.length - 1; i > 0; i--) {
      const j = values[12 + i] % (i + 1);
      [ characters[i], characters[j] ] = [ characters[j], characters[i] ];
    }

    return characters.join('');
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

  async remove(user: User) {
    if(!await this.confirm(this.language.get('Are you sure to delete the user') + ' ' + user.name + ' ' + user.surname + '?'))
      return;

    try {
      await this.userService.api('DELETE', 'user/' + user.id);
      await this.modalCtrl.dismiss(user, 'delete');
    } catch (exception) {
      await this.showError(exception);
    }
  }

  private async confirm(header: string): Promise<boolean> {
    const alert = await this.alert.create({
      header,
      mode: 'ios',
      buttons: [
        { role: 'cancel', text: this.language.get('No') },
        { role: 'confirm', text: this.language.get('Yes') }
      ]
    });

    await alert.present();

    return (await alert.onDidDismiss()).role === 'confirm';
  }

  private async showError(exception: unknown) {
    const toast = await this.toast.create({
      message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
      duration: 1500,
      color: 'danger'
    });

    await toast.present();
  }

}
