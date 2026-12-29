import { Component, EventEmitter, Input, OnInit, Output, ChangeDetectionStrategy } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { User } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'dedalo-user-list',
    templateUrl: './user-list.component.html',
    styleUrls: ['./user-list.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class UserListComponent implements OnInit {
  @Input() selectedUsers: User[] = [];
  @Output() selectedUsersChange = new EventEmitter<User[]>();

  users: User[] = [];
  q?: string;
  page: number = 0;

  constructor(private toast: ToastController,
              public language: LanguageService,
              private user: UserService) { }

  ngOnInit(): void {
    this.load(true);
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
      const users: User[] = await this.user.api('GET', 'user/list/' + this.page, { query: { role: 'Waiter', ...(this.q == undefined || this.q.trim().length === 0) ? {} : { q: this.q } } });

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

  
  isSelected(user: User) {
    return this.selectedUsers.some(({ id }) => user.id === id);
  }

  click(user: User) {
    // Ottengo l'indice dell'utente
    const index = this.selectedUsers.findIndex(({ id }) => id === user.id);

    // Se l'utente non è presente
    if(index === -1)
      // Lo aggiungo
      this.selectedUsers.push(user);
    else
      // Altrimenti rimuovo l'utente
      this.selectedUsers.splice(index, 1);

    // Sollevo l'evento per i nuovi valori
    this.selectedUsersChange.emit(this.selectedUsers);
  }
  
}
