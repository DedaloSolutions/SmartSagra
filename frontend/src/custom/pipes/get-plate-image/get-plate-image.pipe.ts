import { Input, Pipe, PipeTransform, SimpleChanges } from '@angular/core';
import { BehaviorSubject, Observable, Subscriber, Subscription } from 'rxjs';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { UserService } from 'src/providers';

@Pipe({
    name: 'getPlateImage',
    standalone: false
})
export class GetPlateImagePipe implements PipeTransform {
  static cache: { [plateId: number]: BehaviorSubject<string | null> } = {};

  constructor(private user: UserService) { }

  transform(id: number): Observable<string | null> {
    // Se non esiste il subject
    if(GetPlateImagePipe.cache[id] == undefined) {
      // Ne inizializzo uno
      GetPlateImagePipe.cache[id] = new BehaviorSubject<string | null>(null);
    
      // Ottengo l'immagine
      this.user.api('GET', 'plate/' + id + '/picture', { blob: true, reject: false }).then(
        (blob: Blob | null) => {
          // Controllo se ho ottenuto un blob
          if(blob === null)
            return;
          
          // Ottengo l'url dell'immagine
          const url = URL.createObjectURL(blob);

          // Aggiorno l'url
          GetPlateImagePipe.cache[id].next(url);  
        }
      )
    }

    // Restituisco il subject
    return GetPlateImagePipe.cache[id];
  }

}
