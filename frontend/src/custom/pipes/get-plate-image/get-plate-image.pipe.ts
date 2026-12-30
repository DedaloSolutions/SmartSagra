import { Pipe, PipeTransform } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { UserService } from 'src/providers';

@Pipe({
    name: 'getPlateImage',
    standalone: false
})
export class GetPlateImagePipe implements PipeTransform {
  private static cache: { [plateId: number]: BehaviorSubject<string | null> } = {};

  constructor(private user: UserService) { }

  /**
   * Imposta l'indirizzo di un'immagine e libera il precedente
   */
  static set(id: number, url: string | null): void {
    const subject = (this.cache[id] ??= new BehaviorSubject<string | null>(null));
    const { value: previous } = subject;

    subject.next(url);

    if(previous != undefined)
      URL.revokeObjectURL(previous);
  }

  /**
   * Scarica di nuovo un'immagine cambiata, se è già stata mostrata
   */
  static async refresh(id: number, user: UserService): Promise<void> {
    if(this.cache[id] != undefined)
      await this.load(id, user);
  }

  private static async load(id: number, user: UserService): Promise<void> {
    const blob: Blob | null = await user.api('GET', 'plate/' + id + '/picture', { blob: true, reject: false });

    this.set(id, (blob == undefined) ? null : URL.createObjectURL(blob));
  }

  transform(id: number): Observable<string | null> {
    if(GetPlateImagePipe.cache[id] == undefined) {
      GetPlateImagePipe.cache[id] = new BehaviorSubject<string | null>(null);
      GetPlateImagePipe.load(id, this.user);
    }

    return GetPlateImagePipe.cache[id];
  }

}
