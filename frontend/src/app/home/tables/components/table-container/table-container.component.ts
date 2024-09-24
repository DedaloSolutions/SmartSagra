import { Component, ComponentRef, HostListener, Input, OnInit, QueryList, ViewChild, ViewContainerRef } from '@angular/core';
import { TableComponent } from '../table/table.component';
import { Table } from 'src/models';
import { AlertController } from '@ionic/angular';

@Component({
  selector: 'dedalo-table-container',
  templateUrl: './table-container.component.html',
  styleUrls: ['./table-container.component.scss'],
})
export class TableContainerComponent {
  @Input() edit: boolean = false;

  tables: Table[] = [];
  selectedTable?: Table;

  id: number = 1;


  contextOptionsWithoutTable = [
    {
      text: 'Aggiungi tavolo',
      icon: 'add',
      callback: () => {
        this.tables.push({
          id: this.id++,
          name: 'Nuovo tavolo',
          seats: 8,
          rotated: false,

          position: { x: 100, y: 100 },
          size: { width: 200, height: 300 }
        });
      }
    }
  ]

  contextOptionsWithTable = [
    { 
      text: 'Imposta sedie',
      icon: 'build',
      callback: async () => {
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
      }
    },
    { 
      text: 'Ruota',
      icon: 'refresh',
      callback: () => {
        this.selectedTable!.rotated = !this.selectedTable!.rotated;
      }
    },
    {
      text: 'Rinomina',
      icon: 'text',
      callback: async () => {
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
      }
    },
    { 
      text: 'Elimina',
      icon: 'trash',
      callback: () => {
        const index = this.tables.findIndex(({ id }) => this.selectedTable!.id == id);

        if(index !== -1)
          this.tables.splice(index, 1);
      }
    },
  ]


  constructor(private alert: AlertController) {}


  @HostListener('mousedown', ['$event'])
  onMouseDown(event: MouseEvent) {
    this.selectedTable = undefined;
  }
}
