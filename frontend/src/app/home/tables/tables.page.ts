import { Component, ElementRef, HostListener, Input, QueryList, Renderer2, ViewChild, ViewChildren, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { Group, Order, Table } from 'src/models';
import { AddOrderComponent } from './components/add-order/add-order.component';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';
import { TableComponent } from './components/table/table.component';
import { Router } from '@angular/router';
import { ContextMenuComponent } from './components/context-menu/context-menu.component';

@Component({
    selector: 'app-tables',
    templateUrl: './tables.page.html',
    styleUrls: ['./tables.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TablesPage {
  @ViewChild(ContextMenuComponent) contextMenu?: ContextMenuComponent;
  contextUserList: boolean = false;

  @Input() edit: boolean = false;

  @ViewChildren(TableComponent) tableElements?: QueryList<TableComponent>;
  selectedTable?: Table;

  currentOrders?: Order[];


  constructor(private alert: AlertController,
              private toast: ToastController,
              private modalCtrl: ModalController,
              private renderer: Renderer2,
              private router: Router,
              public language: LanguageService,
              public user: UserService,
              public data: DataService) {}




  @HostListener('mousedown', ['$event'])
  onMouseDown(event: MouseEvent) {
    this.selectedTable = undefined;
  }


  async click(table: Table) {
    // Se nessun ordine è selezionato
    if(this.currentOrders == undefined) {
      // Se sono in modalità modifica
      if(this.edit)
        // Seleziono il tavolo
        this.selectedTable = table;
      else
        // Se è l'amministratore a cliccare
        if(this.user.data?.user.role === 'Administrator')
          // Navigo verso il tavolo
          this.router.navigate(['home', 'table', table.id]);
        
      // Esco dalla funzione
      return;
    }


    // Ottengo il componente
    let component: TableComponent | undefined = undefined;

    if(this.tableElements == undefined)
      return;

    for(const tableElement of this.tableElements) {
      if(tableElement.id === table.id) {
        component = tableElement;
        break;
      }
    }

    if(component == undefined)
      return;

    // Verifico se il tavolo è disponibile
    if(!component.element.nativeElement.classList.contains('clickable'))
      return;

    try {
      // Ottengo un colore a caso
      const colors: string[] = ["rgba(255, 99, 132, 1)", "rgba(54, 162, 235, 1)", "rgba(255, 206, 86, 1)", "rgba(75, 192, 192, 1)", "rgba(153, 102, 255, 1)", "rgba(255, 159, 64, 1)", "rgba(46, 204, 113, 1)", "rgba(52, 152, 219, 1)", "rgba(231, 76, 60, 1)", "rgba(241, 196, 15, 1)"];
      const color = colors[Math.floor(Math.random() * colors.length)];

      // Eseguo la richiesta per creare il gruppo
      const group: Group = await this.user.api('POST', 'group', {
        body: {
          name: 'Nuovo gruppo',
          color,
          ordersId: this.currentOrders.map(({ id }) => id),
          tableId: table.id,
        }
      });

      // Aggiungo il gruppo al tavolo
      component.groups.push(group);

      this.closeSelection();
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

  /**
   * Esce dalla selezione del tavolo
   */
  closeSelection() {
    // Rimuovo tutte le classi ai tavoli
    this.tableElements?.forEach(({ element }) => {
      this.renderer.removeClass(element.nativeElement, 'disabled');
      this.renderer.removeClass(element.nativeElement, 'clickable');
    });

    // Rimuovo l'ordine corrente
    this.currentOrders = undefined;
  }

  async saveTable(table: Table) {
    try {
      // Eseguo la richiesta per aggiornare il tavolo
      await this.user.api('PATCH', 'table/' + table.id, {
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

      // Ripristino il tavolo salvato
      const saved: Table | null = await this.user.api('GET', 'table/' + table.id, { reject: false });

      if(saved != undefined)
        this.data.tables = this.data.tables.map((current) => (current.id === saved.id) ? saved : current);
    }
  }

  async add() {
    const modal = await this.modalCtrl.create({
      component: AddOrderComponent,
      cssClass: 'round'
    });

    modal.onDidDismiss().then(
      ({ data: orders }: { data?: Order[] }) => {
        // Se gli ordini non sono specificati
        if(orders == undefined)
          // Esco dalla funzione
          return;

        // Dichiaro l'id del coperto
        const idPlace = 1;

        // Conto quanti coperti sono presenti in tutti gli ordini
        const nPeople = orders.reduce(
          (sum, order) => {
            return sum + (order.plates.find(({ id }) => id === idPlace)?.amount || 0);
          },
        0);

        // Per ogni tavolo
        if(this.tableElements == undefined)
          return;

        for(const tableElement of this.tableElements) {
          const availableSeats = tableElement.seats.length - tableElement.occupatedSeats - tableElement.reserved;

          if(nPeople > availableSeats)
            // Non disponibile
            this.renderer.addClass(tableElement.element.nativeElement, 'disabled');
          else
            // Disponibile
            this.renderer.addClass(tableElement.element.nativeElement, 'clickable');
        }

        // Imposto gli ordini nella variabile globale
        this.currentOrders = orders;
      }
    )

    await modal.present();
  }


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
              rotated: false,
              seats: [null, null, null, null, null, null, null, null],

              position: { x: 10, y: 10 },
              size: { width: 200, height: 300 },

              userIds: []
            }
          });

          // Inserisco il nuovo tavolo
          this.data.tables.push(table);
        } catch (exception) {
          // Creo un toast di errore
          const toast = await this.toast.create({
            message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
            duration: 1500,
            color: 'danger'
          });

          await toast.present();
        }

        // Restituisco true per chiudere il menu
        return true;
      }
    }
  ]

  contextOptionsWithTable = [
    {
      text: this.language.get('Manage waiters'),
      icon: 'people',
      callback: () => {
        // Imposto il flag
        this.contextUserList = true;

        // Conservo il riferimento al tavolo
        const table = this.selectedTable!;

        // Conservo una copia per valore
        const users = JSON.parse(JSON.stringify(table.users));

        // Imposto la promise
        this.contextMenu?.onDidDismiss().then(
          async () => {
            // Imposto il flag
            this.contextUserList = false;

            try {
              // Effettuo la richiesta per aggiornare il tavolo
              await this.user.api('PATCH', 'table/' + table.id, { body: { userIds: table.users.map(({ id }) => id) } });
            } catch (exception) {
              // Imposto nuovamente il valore precedente alla modifica
              table.users = users;

              // Creo un toast di errore
              const toast = await this.toast.create({
                message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
                duration: 1500,
                color: 'danger'
              });

              await toast.present();
            }
          }
        );

        // Restituisco false per prevenire la chiusura del menu
        return false;
      }
    },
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
              value: this.selectedTable!.seats.length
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
            const arr = this.selectedTable!.seats;
            const length = Number.parseInt(seats);

            // Se la nuova lunghezza è minore della lunghezza attuale dell'array
            if(length < arr.length)
              // Ritaglio l'array
              arr.splice(length);
            else if(length > arr.length) {
              // Altrimenti, se la lunghezza è maggiore della lunghezza attuale dell'array
              const oldLength = arr.length;

              // Imposto la nuova dimensione e riempio con null
              arr.length = length;
              arr.fill(null, oldLength);
            }

            // Trovo il componente per richiamare ngOnChanges
            if(this.tableElements != undefined) 
              for(const tableElement of this.tableElements) {
                // Se il componente è il corrente
                if(this.selectedTable!.id === tableElement.id) {
                  // Aggiorno il componente
                  tableElement.ngOnChanges();

                  // Esco dal ciclo
                  break;
                }
              }

            // Salvo il tavolo
            this.saveTable(this.selectedTable!);
          }
        );

        await alert.present();

        // Restituisco true per chiudere il menu
        return true;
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

        // Restituisco true per chiudere il menu
        return true;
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

        // Restituisco true per chiudere il menu
        return true;
      }
    },
    { 
      text: this.language.get('Delete'),
      icon: 'trash',
      callback: async () => {
        // Trovo il tavolo
        const index = this.data.tables.findIndex(({ id }) => this.selectedTable!.id == id);

        if(index === -1)
          return true;

        try {
          // Effettuo la richiesta per eliminarlo
          const table = this.data.tables[index];
          await this.user.api('DELETE', 'table/' + table.id);
        } catch (exception) {
          // Creo un toast di errore
          const toast = await this.toast.create({
            message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
            duration: 1500,
            color: 'danger'
          });

          await toast.present();

          // Se il server lo ha rifiutato, il tavolo resta sulla mappa
          return true;
        }
        
        // Elimino il tavolo dall'array
        this.data.tables.splice(index, 1);

        // Restituisco true per chiudere il menu
        return true;
      }
    }
  ]

  async contextOptionClick(option: { callback: () => Promise<boolean> | boolean }) {
    // Se il callback restituisce true
    if(await option.callback())
      // Chiudo il menu
      this.contextMenu?.close();
  }



}
