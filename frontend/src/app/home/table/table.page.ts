import { Component } from '@angular/core';
import { PopoverController, ToastController } from '@ionic/angular';
import { Group, Order, Plate, Table } from 'src/models';
import { ColorPickerComponent } from './components/color-picker/color-picker.component';
import { ActivatedRoute } from '@angular/router';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
  selector: 'app-table',
  templateUrl: './table.page.html',
  styleUrls: ['./table.page.scss'],
})
export class TablePage {
  table?: Table | null;

  selectedGroup?: Group;
  plates?: Array<{ order: Order, plate: Plate, info: { status: 'new' | 'sent' | 'delivered', notes: string } }>;
  showOrders: boolean = false;

  edit: boolean = false;
  Math = Math;

  constructor(private popover: PopoverController,
              private toast: ToastController,
              private route: ActivatedRoute,
              public language: LanguageService,
              public user: UserService) { }
  
  ngOnInit(): void {
    this.route.paramMap.subscribe(
      async (params) => {
        // Ripulisco il gruppo selezionato
        this.selectedGroup = undefined;


        // Estrapolo l'id
        const idStr: string | null = params.get('id');

        // Verifico sia presente
        if(idStr === null) {
          // Imposto il tavolo a null
          this.table = null;

          // Esco dalla funzione
          return;
        }
        
        // Converto l'id
        const id = Number.parseInt(idStr);

        if(this.user.data?.user?.role === 'Administrator')
          try {
            // Ottengo il tavolo
            this.table = await this.user.api('GET', 'table/' + id);
          } catch (exception) {
            // Ignoro nel caso fosse un 404
            if(exception instanceof RestException && exception.message === 'Table not found')
              return;

            // Creo un toast di errore
            const toast = await this.toast.create({
              message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
              duration: 1500,
              color: 'danger'
            });

            await toast.present();
          }
        else
          // Ottengo il tavolo
          this.table = await this.user.api('GET', 'table/' + id);
      }
    );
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
    this.selectedGroup = this.table.groups[index];
}

  selectGroup(group: Group) {
    // Controllo di non essere in modalità modifica
    if(this.edit)
      return;

    if(this.selectedGroup?.id === group.id) {
      // Ripulisco le variabili
      this.selectedGroup = undefined;
      this.plates = undefined;
    } else {
      // Seleziono il gruppo
      this.selectedGroup = group;

      
      // Costruisco i piatti del gruppo
      const plates: Array<{ order: Order, plate: Plate, info: { status: 'new' | 'sent' | 'delivered', notes: string } }> = [];

      // Per il gruppo attuale
      for(const order of this.selectedGroup.orders)
        // Per ogni piatto
        for(const plateAmount of order.plates) {
          // Estrapolo il piatto
          const plate = this.user.plates.find(({ id }) => plateAmount.id === id)!;

          // Per ogni istanza
          for(const info of plateAmount.info)
            plates.push({ order, plate, info });
        }

      // Aggiorno i piatti
      this.plates = plates;
    }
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

  async saveOrder(order: Order) {
    try {
      // Aggiorno l'ordine
      this.user.api('PATCH', 'order/' + order.id, { body: { ...order, id: undefined, group: undefined } });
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
