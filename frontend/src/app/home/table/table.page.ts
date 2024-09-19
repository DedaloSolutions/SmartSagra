import { Component } from '@angular/core';
import { PopoverController } from '@ionic/angular';
import { Group } from 'src/models';
import { ColorPickerComponent } from './color-picker/color-picker.component';

@Component({
  selector: 'app-table',
  templateUrl: './table.page.html',
  styleUrls: ['./table.page.scss'],
})
export class TablePage {
  seats: number = 15;
  groups: Group[] = [
    { id: 1, name: 'Nome del gruppo', color: 'rgba(255, 0, 0, 1)' }
  ]
  edit: boolean = false;
  Math = Math;


  color: string = 'rgba(255, 0, 0, 1)'

  constructor(private popover: PopoverController) { }
  
  async openColorPicker(group: Group) {
    const popover = await this.popover.create({
      component: ColorPickerComponent,
      componentProps: {
        colorCallback: (color: string) => {
          group.color = color;
        }
      },
      cssClass: 'color-picker-popover',
      mode: 'ios'
    })

    await popover.present();
  }
}
