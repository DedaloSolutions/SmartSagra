import { Component, ChangeDetectionStrategy, OnInit, OnDestroy } from '@angular/core';
import { AlertController, PopoverController, ToastController } from '@ionic/angular';
import { Group, Order, Plate, PlateAmount, PlateStatus, Table } from 'src/models';
import { ColorPickerComponent } from './components/color-picker/color-picker.component';
import { ActivatedRoute } from '@angular/router';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';

interface TablePlate {
  order: Order,
  plate: Plate,
  index: number,
  info: PlateAmount['info'][number]
}

@Component({
    selector: 'app-table',
    templateUrl: './table.page.html',
    styleUrls: ['./table.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TablePage implements OnInit, OnDestroy {
  tableIndex: number = -1;
  groupIndex: number = -1;
  plates?: TablePlate[];

  showOrders: boolean = false;
  edit: boolean = false;

  Math = Math;

  constructor(private popover: PopoverController,
              private toast: ToastController,
              private alert: AlertController,
              private route: ActivatedRoute,
              public language: LanguageService,
              public user: UserService,
              private data: DataService) { }
  
  ngOnInit(): void {
    // Creo la sottoscrizione per i parametri nell'url
    this.route.paramMap.subscribe(
      async (params) => {
        // Ripulisco il gruppo selezionato
        this.groupIndex = -1;


        // Estrapolo l'id
        const idStr: string | null = params.get('id');

        // Verifico sia presente
        if(idStr === null) {
          // Imposto il tavolo a null
          this.tableIndex = -1;

          // Esco dalla funzione
          return;
        }
        
        // Converto l'id
        const id = Number.parseInt(idStr);
        
        // Ottengo il tavolo
        this.tableIndex = this.data.tables.findIndex(table => table.id === id);
      }
    );

    // Aggiungo gli eventi asincroni
    this.user.socket?.on('order:edit', this.onOrderEdit);
    this.user.socket?.on('table:delete', this.onTableDelete);
    this.user.socket?.on('group:delete', this.onGroupDelete);
    this.user.socket?.on('order:delete', this.onOrderDelete);
  }

  ngOnDestroy(): void {
    // Rimuovo gli eventi asincroni
    this.user.socket?.off('order:edit', this.onOrderEdit);
    this.user.socket?.off('table:delete', this.onTableDelete);
    this.user.socket?.off('group:delete', this.onGroupDelete);
    this.user.socket?.off('order:delete', this.onOrderDelete);
  }


  onTableDelete = (tableId: number) => {
    // Se non riguarda il tavolo corrente, lo ignoro
    if(this.table?.id !== tableId)
      return;

    // Altrimenti deseleziono tavolo e gruppo
    this.tableIndex = -1;
    this.groupIndex = -1;
  }

  onGroupDelete = (groupId: number) => {
    // Se non c'è nessun gruppo selezionato, lo ignoro
    if(this.selectedGroup == undefined)
      return;

    // Se non riguarda il gruppo selezionato, lo ignoro
    if(this.selectedGroup.id !== groupId)
      return;

    // Altrimenti deseleziono il tavolo
    this.groupIndex = -1;
  }

  onOrderEdit = (order: Order) => {
    // Mi assicuro ci sia un tavolo selezionato
    if(this.table == undefined)
      return;

    // Mi assicuro ci sia un gruppo selezionato
    if(this.selectedGroup == undefined)
      return;

    // Ottengo il gruppo
    const group = this.table.groups.find(({ orders }) => orders.some(({ id }) => id === order.id));

    if(group == undefined || group.id !== this.selectedGroup.id)
      return;

    // Aggiorno i piatti
    this.updatePlates();
  }

  onOrderDelete = (orderId: number) => {
    // Mi assicuro ci sia un tavolo selezionato
    if(this.table == undefined)
      return;

    // Mi assicuro ci sia un gruppo selezionato
    if(this.selectedGroup == undefined)
      return;

    // Ottengo il gruppo
    const group = this.table.groups.find(({ orders }) => orders.some(({ id }) => id === orderId));

    if(group == undefined || group.id !== this.selectedGroup.id)
      return;

    // Aggiorno i piatti
    this.updatePlates();
  }


  get table(): Table | undefined {
    if(this.tableIndex === -1)
      return;

    return this.data.tables[this.tableIndex];
  }

  get selectedGroup(): Group | undefined {
    if(this.groupIndex === -1)
      return;

    return this.table?.groups[this.groupIndex];
  }


  changeGroup(direction: 'previous' | 'next') {
    // Verifico che il tavolo sia presente
    if(this.table == undefined)
      return;

    // Ottengo l'indice del gruppo corrente
    let index = this.table.groups.findIndex((group) => group.id === this.selectedGroup?.id);

    // Aggiorno l'indice secondo la direzione
    if(direction === 'previous')
        index = (index - 1 + this.table.groups.length) % this.table.groups.length;
    else
        index = (index + 1) % this.table.groups.length;
    
    // Ottengo il gruppo e aggiorno il gruppo selezionato
    this.groupIndex = index;

    // Aggiorno i piatti
    this.updatePlates();
}

  selectGroup(group: Group) {
    // Controllo di non essere in modalità modifica
    if(this.edit)
      return;

    // Controllo sia presente un tavolo
    if(this.table == undefined)
      return;

    if(this.selectedGroup?.id === group.id)
      // Ripulisco le variabili
      this.groupIndex = -1;
    else {
      // Ottengo l'indice del gruppo
      const index = this.table.groups.findIndex(({ id }) => id === group.id);

      // Seleziono il gruppo
      this.groupIndex = index;
    }

    // Aggiorno i piatti
    this.updatePlates();
  }

  async setGroupColor(group: Group) {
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

    popover.onDidDismiss().then(
      () => {
        // Salvo il gruppo
        this.saveGroup(group);
      }
    );

    await popover.present();
  }


  updatePlates(): void {
    // Se nessun gruppo è selezionato
    if(this.selectedGroup == undefined) {
      // Ripulisco i piatti
      this.plates = undefined;

      // Esco dalla funzione
      return;
    }


    // Costruisco i piatti del gruppo
    const plates: TablePlate[] = [];

    // Per il gruppo attuale
    for(const order of this.selectedGroup.orders)
      // Per ogni piatto
      for(const plateAmount of order.plates) {
        // Estrapolo il piatto
        const plate = this.data.getOrderedPlate(plateAmount);

        // Per ogni istanza
        plateAmount.info.forEach((info, index) => plates.push({ order, plate, index, info }));
      }

    // Aggiorno i piatti
    this.plates = plates;
  }


  async selectSeat(i: number) {
    // Verifico che il tavolo sia presente
    if(this.table == undefined)
      return;

    // Controllo che ci sia un gruppo selezionato
    if(this.selectedGroup == undefined)
      return;

    // Controllo di essere in modalità modifica
    if(!this.edit)
      return;

    // Aggiorno il valore della sedia
    this.table.seats[i] = ((this.table.seats[i] == null) ? this.selectedGroup.id : null);

    // Salvo il tavolo
    await this.saveTable();
  }

  getSeatColor(i: number) {
    // Verifico che il tavolo sia presente
    if(this.table == undefined)
      return;

    // Ottengo l'id del gruppo
    const groupId: number | null = this.table.seats[i];

    // Se non c'è alcun id, restituisco undefined
    if(groupId == undefined)
      return undefined;

    // Ottengo il gruppo
    const group = this.table.groups.find(({ id }) => groupId === id);

    // Restituisco il colore
    return group?.color;
  }


  async saveTable() {
    // Verifico che sia presente il tavolo
    if(this.table == undefined)
      return;

    try {
      // Aggiorno il tavolo
      this.user.api('PATCH', 'table/' + this.table.id, { body: { ...this.table, id: undefined, groups: undefined } });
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

  async saveGroup(group: Group) {
    try {
      // Aggiorno il gruppo
      this.user.api('PATCH', 'group/' + group.id, { body: { ...group, id: undefined, orders: undefined } });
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
   * Controlla se un ordine può essere inviato alla cucina
   */
  canSend(order: Order): boolean {
    return !this.data.settings.paymentRequired || this.data.getDue(order) === 0;
  }

  getStatusLabel(status: PlateStatus): string {
    return this.language.get({ new: 'New', sent: 'Sent to kitchen', ready: 'Ready to serve', delivered: 'Delivered to the table' }[status]);
  }

  async setStatus({ order, plate, index }: TablePlate, status: PlateStatus) {
    try {
      // Cambio lo stato e aggiorno l'ordine con la risposta
      this.data.onOrderEdit(await this.user.api('PATCH', 'order/' + order.id + '/status', { body: { status, items: [ { plateId: plate.id, index } ] } }));
      this.updatePlates();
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

  async saveNotes({ order, plate, index, info }: TablePlate) {
    // Fuori dalla modalità modifica le note sono in sola lettura
    if(!this.edit)
      return;

    try {
      // Aggiorno solo la nota, perché nel frattempo il cliente potrebbe aver aggiunto dei piatti
      await this.user.api('PATCH', 'order/' + order.id + '/notes', { body: { plateId: plate.id, index, notes: info.notes } });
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


  async deleteGroup(group: Group) {
    const alert = await this.alert.create({
      message: this.language.get('Are you sure to delete the group') + ' "' + group.name + '" ?',
      mode: 'ios',
      buttons: [
        {
          text: this.language.get('Cancel'),
          role: 'cancel'
        },
        {
          text: this.language.get('Delete'),
          role: 'destructive'
        }
      ]
    });

    alert.onDidDismiss().then(
      async ({ role }) => {
        // Verifico che l'utente abbia scelto elimina
        if(role !== 'destructive')
          return;

        // Verifico sia presente il tavolo
        if(this.table == undefined)
          return;
        
        try {
          // Effettuo la richiesta
          await this.user.api('DELETE', 'group/' + group.id);

          // Aggiorno il tavolo
          this.table.seats = this.table.seats.map((groupId) => (groupId === group.id) ? null : groupId);

          // Trovo l'indice del gruppo
          const index = this.table.groups.findIndex(({ id }) => id === group.id);

          if(index === -1)
            return;

          // Rimuovo il gruppo
          this.table.groups.splice(index, 1);

          // Se è il gruppo selezionato
          if(this.selectedGroup?.id === group.id)
            // Rimuovo il gruppo selezionato
            this.groupIndex = -1;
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
    );

    await alert.present();
  }
}
