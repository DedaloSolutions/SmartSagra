import { Pipe, PipeTransform } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { UserService } from 'src/providers';

@Pipe({
  name: 'getUserImage'
})
export class GetUserImagePipe implements PipeTransform {
  static cache: { [plateId: number]: BehaviorSubject<string> } = {};

  constructor(private user: UserService) { }

  transform(id: number, defaultUrl: string = 'assets/images/avatar.svg'): Observable<string | null> {
    // Se non esiste il subject
    if(UserAvatarComponent.cache[id] == undefined) {
      // Ne inizializzo uno
      UserAvatarComponent.cache[id] = new BehaviorSubject<string | null>(null);
    
      // Ottengo l'immagine
      this.user.api('GET', 'user/' + id + '/picture', { blob: true, reject: false }).then(
        (blob: Blob | null) => {
          // Controllo se ho ottenuto un blob
          if(blob === null)
            return;
          
          // Ottengo l'url dell'immagine
          const url = URL.createObjectURL(blob);

          // Aggiorno l'url
          UserAvatarComponent.cache[id].next(url);  
        }
      )
    }

    // Restituisco il subject
    return UserAvatarComponent.cache[id];
  }

}
