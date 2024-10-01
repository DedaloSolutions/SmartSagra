import { Input, Pipe, PipeTransform, SimpleChanges } from '@angular/core';
import { BehaviorSubject, Observable, Subscriber, Subscription } from 'rxjs';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { UserService } from 'src/providers';

@Pipe({
  name: 'getPlateImage'
})
export class GetPlateImagePipe implements PipeTransform {
  private static observables: { [id: number]: Observable<string> } = {};
  private static subscribers: { [id: number]: Subscriber<string> } = {};

  static cache: { [plateId: number]: BehaviorSubject<string> } = {};


  transform(id: number): Observable<string> {
    // Se non esiste il subject
    if(GetPlateImagePipe.cache[id] == undefined) {
      // Ne inizializzo uno
      GetPlateImagePipe.cache[id] = new BehaviorSubject<string>('assets/images/default-food.svg');
    
      // Ottengo l'immagine
      // GetPlateImagePipe.cache[id].next(...);  
    }

    // Restituisco il subject
    return GetPlateImagePipe.cache[id];
  }

}
