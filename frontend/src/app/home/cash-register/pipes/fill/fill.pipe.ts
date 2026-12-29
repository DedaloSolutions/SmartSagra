import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
    name: 'fill',
    standalone: false
})
export class FillPipe implements PipeTransform {

  transform(value: string | number, filler: string = '0', length: number = 5): string {
    // Se è un numero
    if(typeof value === 'number')
      // Lo converto in stringa
      value = value.toString();

    // Completo la stringa e la restituisco
    return Array.from({ length: (length - value.length) }, () => filler).join('') + value;
  }

}
