import { Component, HostListener, Input, OnInit } from '@angular/core';
import { AlertController, ModalController } from '@ionic/angular';
import { Table } from 'src/models';
import { AddOrderComponent } from './components/add-order/add-order.component';

@Component({
  selector: 'app-tables',
  templateUrl: './tables.page.html',
  styleUrls: ['./tables.page.scss'],
})
export class TablesPage {
  @Input() edit: boolean = false;

  tables: Table[] = [];
  selectedTable?: Table;

  contextOptionsWithoutTable = [
    {
      text: 'Aggiungi tavolo',
      icon: 'add',
      callback: () => {
        // Genero un uuid casuale
        let uuid = '';

        while(this.tables.some((table) => table.uuid === uuid)) 
          uuid = Math.random().toString(36).substring(2, 10);
        

        // Inserisco il nuovo tavolo
        this.tables.push({
          uuid,

          name: 'Nuovo tavolo',
          seats: 8,
          rotated: false,

          position: { x: 10, y: 10 },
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
          mode: 'ios',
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
        // Imposto il tavolo come ruotato
        this.selectedTable!.rotated = !this.selectedTable!.rotated;
      }
    },
    {
      text: 'Rinomina',
      icon: 'text',
      callback: async () => {
        const alert = await this.alert.create({
          header: 'Inserisci il nome del tavolo',
          mode: 'ios',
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
        const index = this.tables.findIndex(({ uuid }) => this.selectedTable!.uuid == uuid);

        if(index !== -1)
          this.tables.splice(index, 1);
      }
    },
  ]


  constructor(private alert: AlertController,
              private modalCtrl: ModalController) {}

  @HostListener('mousedown', ['$event'])
  onMouseDown(event: MouseEvent) {
    this.selectedTable = undefined;
  }


  async add() {
    const modal = await this.modalCtrl.create({
      component: AddOrderComponent,
      cssClass: 'round'
    });

    modal.onDidDismiss().then(
      ({ data }: { data?: number[] }) => {
        // TODO
      }
    )

    await modal.present();
  }


}
