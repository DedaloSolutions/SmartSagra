import { Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from 'src/providers';

@Pipe({
    name: 'getPrice',
    // Il risultato dipende anche dalla lingua scelta
    pure: false,
    standalone: false
})
export class GetPricePipe implements PipeTransform {

  constructor(private language: LanguageService) { }

  transform(value: number): string {
    return this.language.formatPrice(value);
  }

}
