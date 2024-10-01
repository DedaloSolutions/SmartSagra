import { Input, Pipe, PipeTransform, SimpleChanges } from '@angular/core';
import { BehaviorSubject, Observable, Subscriber, Subscription } from 'rxjs';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { UserService } from 'src/providers';

@Pipe({
  name: 'getPlateImage'
})
export class GetPlateImagePipe implements PipeTransform {
  static cache: { [plateId: number]: BehaviorSubject<string> } = {};

  transform(id: number, defaultUrl: string = 'assets/images/default-food.svg'): Observable<string> {
    // Se non esiste il subject
    if(GetPlateImagePipe.cache[id] == undefined) {
      // Ne inizializzo uno
      GetPlateImagePipe.cache[id] = new BehaviorSubject<string>(defaultUrl);
    
      // Ottengo l'immagine
      // GetPlateImagePipe.cache[id].next(...);  
    }

    // Restituisco il subject
    return GetPlateImagePipe.cache[id];
  }

}
