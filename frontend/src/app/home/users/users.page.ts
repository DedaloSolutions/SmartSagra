import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { User } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';
import { UserFormComponent } from './components/user-form/user-form.component';

@Component({
    selector: 'app-users',
    templateUrl: './users.page.html',
    styleUrls: ['./users.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class UsersPage implements OnInit, OnDestroy {
  users: User[] = [];
  q?: string;
  loaded: boolean = false;
  more: boolean = false; // Indica se ci sono altri utenti da caricare
  private page: number = 0;

  // Identifica l'ultimo caricamento, per ignorare le risposte arrivate in ritardo
  private loadId: number = 0;

  constructor(private modalCtrl: ModalController,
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
    this.userService.socket?.on('connect', this.reload);
  }

  ngOnDestroy(): void {
    // Rimuovo i listener per gli eventi websocket
    this.userService.socket?.off('user:add', this.onUserAdd);
    this.userService.socket?.off('user:edit', this.onUserEdit);
    this.userService.socket?.off('user:delete', this.onUserDelete);
    this.userService.socket?.off('connect', this.reload);
  }


  // Dopo una riconnessione ricarico l'elenco, perché le modifiche nel frattempo sono andate perse
  private reload = () => this.load(true);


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


  async load(startOver: boolean = false, event?: { target: { complete: () => void } }) {
    const loadId = ++this.loadId;
    const page = startOver ? 0 : this.page;

    try {
      // Ottengo gli utenti
      const q = this.q?.trim() ?? '';
      const users: User[] = await this.userService.api('GET', 'user/list/' + page, { query: (q.length === 0) ? {} : { q } });

      // Durante la ricerca le risposte possono arrivare in ritardo
      if(loadId !== this.loadId)
        return;

      this.page = page + 1;
      this.more = (users.length > 0);
      this.users = startOver ? users : [ ...this.users, ...users.filter(({ id }) => !this.users.some((user) => user.id === id)) ];
    } catch (exception) {
      await this.showError(exception);
    } finally {
      this.loaded = true;

      // Termino l'evento, se presente
      event?.target.complete();
    }
  }

  /**
   * Apre la scheda di un utente, oppure quella per aggiungerne uno
   */
  async open(user?: User) {
    const modal = await this.modalCtrl.create({
      component: UserFormComponent,
      componentProps: { user },
      cssClass: 'sheet'
    });

    await modal.present();

    const { role, data } = await modal.onDidDismiss<User>();

    if(data == undefined)
      return;

    if(role === 'add')
      this.onUserAdd(data);
    else if(role === 'edit')
      this.onUserEdit(data);
    else if(role === 'delete')
      this.onUserDelete(data.id);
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
