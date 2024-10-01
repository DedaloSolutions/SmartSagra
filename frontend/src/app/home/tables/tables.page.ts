import { Component, HostListener, Input, OnInit } from '@angular/core';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { Table } from 'src/models';
import { AddOrderComponent } from './components/add-order/add-order.component';
import { LanguageService, RestException, UserService } from 'src/providers';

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
      text: this.language.get('Add table'),
      icon: 'add',
      callback: async () => {
        try {
          // Eseguo la richiesta per un nuovo tavolo
          const table = await this.user.api('POST', 'table', {
            body: {
              name: 'Nuovo tavolo',
              seats: 8,
              rotated: false,
    
              position: { x: 10, y: 10 },
              size: { width: 200, height: 300 }
            }
          });

          // Inserisco il nuovo tavolo
          this.tables.push(table);
        } catch (exception) {
          // Creo un toast di errore
          const toast = await this.toast.create({
            message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
            duration: 1500,
            color: 'danger'
          });

          await toast.present();
        }
      }
    }
  ]

  contextOptionsWithTable = [
    { 
      text: this.language.get('Set seats'),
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
            // Verifico che sia stato confermato l'alert
            if(role !== 'confirm')
              return;

            // Imposto i nuovi posti a sedere
            this.selectedTable!.seats = Number.parseInt(seats);

            // Salvo il tavolo
            this.saveTable(this.selectedTable!);
          }
        );

        await alert.present();
      }
    },
    { 
      text: this.language.get('Rotate'),
      icon: 'refresh',
      callback: () => {
        // Imposto il tavolo come ruotato
        this.selectedTable!.rotated = !this.selectedTable!.rotated;

        // Aggiorno il tavolo
        this.saveTable(this.selectedTable!);
      }
    },
    {
      text: this.language.get('Rename'),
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
            // Verifico che l'alert sia stato confermato
            if(role !== 'confirm')
              return;

            // Aggiorno il nome
            this.selectedTable!.name = name;

            // Salvo il tavolo
            this.saveTable(this.selectedTable!);
          }
        );

        await alert.present();
      }
    },
    { 
      text: this.language.get('Delete'),
      icon: 'trash',
      callback: async () => {
        // Trovo il tavolo
        const index = this.tables.findIndex(({ id }) => this.selectedTable!.id == id);

        if(index === -1)
          return;

        try {
          // Effettuo la richiesta per eliminarlo
          const table = this.tables[index];
          await this.user.api('DELETE', 'table/' + table.id);
        } catch (exception) {
          // Creo un toast di errore
          const toast = await this.toast.create({
            message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
            duration: 1500,
            color: 'danger'
          });

          await toast.present();
        }
        
        // Elimino il tavolo dall'array
        this.tables.splice(index, 1);
      }
    },
  ]


  constructor(private alert: AlertController,
              private toast: ToastController,
              private modalCtrl: ModalController,
              public language: LanguageService,
              private user: UserService) {}

  async ionViewWillEnter() {
    this.tables = await this.user.api('GET', 'table/list');
  }

  @HostListener('mousedown', ['$event'])
  onMouseDown(event: MouseEvent) {
    this.selectedTable = undefined;
  }


  async saveTable(table: Table) {
    try {
      // Eseguo la richiesta per aggiornare il tavolo
      this.user.api('PATCH', 'table/' + table.id, {
        body: {
          ...table,
          id: undefined
        }
      });
    } catch (exception) {
      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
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
