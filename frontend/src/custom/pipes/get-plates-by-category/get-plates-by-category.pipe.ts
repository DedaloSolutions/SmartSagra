import { Pipe, PipeTransform } from '@angular/core';
import { Plate } from 'src/models';

@Pipe({
    name: 'getPlatesByCategory',
    standalone: false
})
export class GetPlatesByCategoryPipe implements PipeTransform {

  transform(id: number, plates: Plate[]): Plate[] {
    return plates.filter(({ categoryId }) => id === categoryId);
  }

}
