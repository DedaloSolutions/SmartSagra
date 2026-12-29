import { Pipe, PipeTransform } from '@angular/core';
import { Plate } from 'src/models';

@Pipe({
    name: 'getPlate',
    standalone: false
})
export class GetPlatePipe implements PipeTransform {

  transform<T extends { id: number }>(id: number, plates: T[]): T {
    return plates.find((plate) => plate.id === id)!;
  }

}
