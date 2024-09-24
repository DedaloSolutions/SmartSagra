import { Component, ComponentRef, HostListener, Input, OnInit, ViewChild, ViewContainerRef } from '@angular/core';
import { TableComponent } from '../table/table.component';
import { Table } from 'src/models';
import { AlertController } from '@ionic/angular';

@Component({
  selector: 'dedalo-table-container',
  templateUrl: './table-container.component.html',
  styleUrls: ['./table-container.component.scss'],
})
export class TableContainerComponent {
  tables: Table[] = [];
  id: number = 1;
  selectedTable?: Table;

  @Input() edit: boolean = false;

  constructor(private alert: AlertController) {}


  contextOptionsWithoutTable: Array<{ id: string, text: string, icon: string }> = [
    { id: 'add table', text: 'Aggiungi tavolo', icon: 'add' }
  ]

  contextOptionsWithTable: Array<{ id: string, text: string, icon: string }> = [
    { id: 'set seat', text: 'Imposta sedie', icon: 'build' },
    { id: 'rotate', text: 'Ruota', icon: 'refresh' },
    { id: 'rename table', text: 'Rinomina', icon: 'text' },
    { id: 'delete table', text: 'Elimina', icon: 'trash' },
  ]


  async context(optionId: string) {
    switch(optionId) {
      case 'add table': {
        this.tables.push({ id: this.id++, name: 'Nuovo tavolo', seats: 8, rotated: false });
        break;
      }

      case 'rename table': {
        const alert = await this.alert.create({
          header: 'Inserisci il nome del tavolo',
          inputs: [
            {
              type: 'text',
              name: 'name',
              label: 'Nome',
              value: this.selectedTable!.name
            }
          ],
          buttons: [
            { role: 'cancel', text: 'Annulla' },
            { role: 'confirm', text: 'Conferma' }
          ]
        });

        alert.onDidDismiss().then(
          ({ role, data: { values: { name }} }) => {
            if(role !== 'confirm')
              return;

            this.selectedTable!.name = name;
          }
        );

        await alert.present();

        break;
      }

      case 'rotate': {
        this.selectedTable!.rotated = !this.selectedTable!.rotated;
        
        break;
      }

      case 'set seat': {
        const alert = await this.alert.create({
          header: 'Inserisci il numero di sedie',
          inputs: [
            {
              type: 'number',
              min: 0,
              name: 'seats',
              label: 'Numero di posti',
              value: this.selectedTable!.seats
            }
          ],
          buttons: [
            { role: 'cancel', text: 'Annulla' },
            { role: 'confirm', text: 'Conferma' }
          ]
        });

        alert.onDidDismiss().then(
          ({ role, data: { values: { seats }} }) => {
            if(role !== 'confirm')
              return;

            this.selectedTable!.seats = Number.parseInt(seats);
          }
        );

        await alert.present();

        break;
      }

      case 'delete table': {
        const index = this.tables.findIndex(({ id }) => this.selectedTable!.id == id);

        if(index !== -1)
          this.tables.splice(index, 1);

        break;
      }
    }
  }


  @HostListener('mousedown', ['$event'])
  onMouseDown(event: MouseEvent) {
    this.selectedTable = undefined;
  }
}
