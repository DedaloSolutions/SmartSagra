import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
    name: 'getPrice',
    standalone: false
})
export class GetPricePipe implements PipeTransform {

  transform(value: number): string {
    return `${value.toFixed(2).replace('.', ',')} €`;
  }

}
