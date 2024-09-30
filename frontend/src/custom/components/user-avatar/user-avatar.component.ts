import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { BehaviorSubject, Subscription } from 'rxjs';
import { UserService } from 'src/providers';

@Component({
  selector: 'dedalo-user-avatar',
  templateUrl: './user-avatar.component.html',
  styleUrls: ['./user-avatar.component.scss'],
})
export class UserAvatarComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) profileId!: number | null;
  @Input() edit: boolean = false;

  @Input() url: string | null = null;
  @Output() urlChange = new EventEmitter<string | null>();

  @Input() defaultUrl: string = 'assets/images/avatar.svg';

  static cache: { [userId: number]: BehaviorSubject<string | null> } = {};
  subscription?: Subscription;


  constructor(private user: UserService) { }

  async ngOnChanges(changes: SimpleChanges): Promise<void> {
    const profileId = changes['profileId'];

    // Se è stato modificato l'user id
    if(profileId != undefined) {
      // Ottengo l'url dell'immagine
      const url = (profileId.currentValue === null) ? null : await UserAvatarComponent.getUrl(this.user, profileId.currentValue);

      // Aggiorno l'immagine visualizzata
      this.url = (url === null) ? this.defaultUrl : url;

      // Se il valore precedente è diverso da quello attuale, aggiorno la sottoscrizione
      if(profileId.previousValue !== profileId.currentValue) {
        // Se è presente una sottoscrizione
        if(this.subscription != undefined)
          // Mi disiscrivo
          this.subscription.unsubscribe();

        // Creo una nuova sottoscrizione
        this.subscription = UserAvatarComponent.cache[profileId.currentValue]?.subscribe(
          (url: string | null) => {
            this.url = (url === null) ? this.defaultUrl : url;
          }
        );
      }
    }
  }

  ngOnDestroy(): void {
    // Se è presente una sottoscrizione
    if(this.subscription != undefined)
      // Mi disiscrivo
      this.subscription.unsubscribe();
  }


  updateUrl(url: string | null) {
    this.url = url;
    this.urlChange.emit(url);
  }


  static async getUrl(user: UserService, profileId: number): Promise<string | null> {
    // Se l'user id è presente nelle cache
    if(UserAvatarComponent.cache[profileId] != undefined)
      // Altrimenti aggiorno quello attuale
      return UserAvatarComponent.cache[profileId].value;

    // Richiedo l'immagine profilo
    const blob: Blob | null = await user.api('GET', 'user' + ((profileId === user.data?.user.id) ? '' : '/' + profileId) + '/picture', { blob: true, reject: false });

    // Ottengo l'url dell'immagine
    const url = (blob === null) ? null : URL.createObjectURL(blob);

    // Inizializzo un nuovo BehaviorSubject
    UserAvatarComponent.cache[profileId] = new BehaviorSubject(url);
    
    // Restituisco l'url
    return url;
  }

  static updateUrl(url: string | null, profileId: number) {
    if(UserAvatarComponent.cache[profileId] == undefined)
      return;

    UserAvatarComponent.cache[profileId].next(url);
  }

  static clearCache(): void {
    for(const profileId of Object.keys(UserAvatarComponent.cache)) {
      const url = UserAvatarComponent.cache[<unknown> profileId as keyof typeof UserAvatarComponent.cache].value
      
      if(url != undefined)
        URL.revokeObjectURL(url);
    }

    UserAvatarComponent.cache = {};
  }

  static async urlToBase64(url: string): Promise<string> {
    // Ottengo il contenuto dell'url
    const response = await fetch(url);

    // Lo converto in blob
    const blob = await response.blob();

    // Ed infine lo converto in una stringa in base64
    const base64 = await new Promise<string>(
      (resolve, reject) => {
        // Inizializzo il file reader
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;

        // Analizzo il blob
        reader.readAsDataURL(blob);
      }
    );

    // Restituisco la stringa in base 64
    return base64;
  }
}
