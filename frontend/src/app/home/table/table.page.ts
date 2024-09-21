import { Component } from '@angular/core';
import { PopoverController } from '@ionic/angular';
import { Group, Plate } from 'src/models';
import { ColorPickerComponent } from './components/color-picker/color-picker.component';

@Component({
  selector: 'app-table',
  templateUrl: './table.page.html',
  styleUrls: ['./table.page.scss'],
})
export class TablePage {
  seats: number = 15;

  groups: Group[] = [
    { id: 1, name: 'Gruppo 1', color: 'rgba(160, 196, 255, 1)', seats: [0, 2] },
    { id: 2, name: 'Gruppo 2', color: 'rgba(255, 214, 165, 1)', seats: [] },
  ]
  selectedGroup?: Group;

  plates: Array<{ id: number, name: string, status: 'New order' | 'Sent to kitchen' | 'Delivered to table', notes: string }> = [
    { id: 1, name: 'Coperto', status: 'New order', notes: '' }
  ]

  showOrders: boolean = false;
  edit: boolean = false;
  Math = Math;

  constructor(private popover: PopoverController) { }
  
  selectGroup(group: Group) {
    // Controllo di non essere in modalità modifica
    if(this.edit)
      return;

    if(this.selectedGroup?.id === group.id)
      this.selectedGroup = undefined;
    else
      this.selectedGroup = group;
  }

  selectSeat(i: number) {
    // Controllo che ci sia un gruppo selezionato
    if(this.selectedGroup == undefined)
      return;

    // Controllo di essere in modalità modifica
    if(!this.edit)
      return;


    // Se è già presente in qualche gruppo
    const group = this.groups.find(group => group.seats.includes(i));

    if(group != undefined && group.id !== this.selectedGroup.id) {
      // Rimuovo il posto
      const index = group.seats.findIndex(seatIndex => i === seatIndex);
      group.seats.splice(index, 1);
    }


    // Ottengo l'indice della sedia nel gruppo selezionato
    const index = this.selectedGroup.seats.findIndex(seatIndex => i === seatIndex);

    // Se non è presente
    if(index === -1)
      // Lo aggiungo
      this.selectedGroup.seats.push(i);
    else
      // Altrimenti lo rimuovo
      this.selectedGroup.seats.splice(index, 1);
  }

  getSeatColor(i: number) {
    // Ottengo il gruppo
    const group = this.groups.find(group => group.seats.includes(i));

    // Se è presente il gruppo
    if(group != undefined)
      // Restituisco il colore
      return group.color;

    // Altrimenti restituisco undefined
    return undefined;
  }


  async openColorPicker(group: Group) {
    // Controllo di essere in modalità modifica
    if(!this.edit)
      return;

    const popover = await this.popover.create({
      component: ColorPickerComponent,
      cssClass: 'color-picker-popover',
      mode: 'ios',
      componentProps: {
        color: group.color,
        colorCallback: (color: string) => group.color = color
      }
    })

    await popover.present();
  }


  value: boolean = false;

  test(event: boolean) {
    console.log(event);
    this.value = event;
  }
}
