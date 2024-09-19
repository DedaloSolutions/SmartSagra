import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'toCollection'
})
export class ToCollectionPipe implements PipeTransform {

  transform(value: number): number[] {
    return Array(value).fill(0).map((x, i) => i);
  }

}
