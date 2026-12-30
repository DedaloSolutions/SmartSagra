import { Component, ChangeDetectionStrategy, OnInit, OnDestroy } from '@angular/core';
import { AlertController, ModalController, PopoverController, ToastController } from '@ionic/angular';
import { Group, Order, PlateAmount, PlateStatus, Table } from 'src/models';
import { ColorPickerComponent } from './components/color-picker/color-picker.component';
import { ReplacedItem, ReplacePlateComponent } from './components/replace-plate/replace-plate.component';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';

interface TablePlate {
  order: Order,
  plateId: number,
  index: number,
  info: PlateAmount['info'][number]
}

// Porzioni uguali, mostrate insieme
interface Row {
  key: string,
  name: string,
  notes: string,
  canSend: boolean,
  soldOut: boolean,
  items: TablePlate[]
}

interface Section {
  status: PlateStatus,
  label: string,
  rows: Row[]
}

@Component({
    selector: 'app-table',
    templateUrl: './table.page.html',
    styleUrls: ['./table.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TablePage implements OnInit, OnDestroy {
  private tableId?: number;
  private groupId?: number;
  private splitKeys: Set<string> = new Set(); // Righe divise nelle singole porzioni
  private subscription?: Subscription;

  edit: boolean = false;
  saving: boolean = false;

  Math = Math;

  constructor(private popover: PopoverController,
              private toast: ToastController,
              private alert: AlertController,
              private modalCtrl: ModalController,
              private route: ActivatedRoute,
              public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  ngOnInit(): void {
    // Passando da un tavolo all'altro cambia solo il parametro nell'url
    this.subscription = this.route.paramMap.subscribe((params) => {
      this.tableId = Number.parseInt(params.get('id') ?? '');
      this.groupId = undefined;
      this.splitKeys.clear();
      this.edit = false;
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }


  get table(): Table | undefined {
    return this.data.tables.find(({ id }) => id === this.tableId);
  }

  /**
   * Gruppo scelto, oppure il primo del tavolo
   */
  get selectedGroup(): Group | undefined {
    return this.table?.groups.find(({ id }) => id === this.groupId) ?? this.table?.groups[0];
  }

  selectGroup(group: Group) {
    this.groupId = group.id;
    this.splitKeys.clear();
  }


  /**
   * Piatti del gruppo divisi per stato, con le porzioni uguali in una sola riga
   */
  get sections(): Section[] {
    const sections: Section[] = [
      { status: 'unavailable', label: 'Ran out, to be replaced', rows: [] },
      { status: 'ready', label: 'Ready to serve', rows: [] },
      { status: 'new', label: 'To send to the kitchen', rows: [] },
      { status: 'sent', label: 'Sent to kitchen', rows: [] },
      { status: 'delivered', label: 'Delivered to the table', rows: [] }
    ];

    for(const order of this.selectedGroup?.orders ?? []) {
      const canSend = this.canSend(order);

      for(const plate of order.plates) {
        // I coperti non passano dalla cucina e non si consegnano
        if(plate.id === this.data.placeId)
          continue;

        const { name, soldOut } = this.data.getOrderedPlate(plate);

        plate.info.forEach((info, index) => {
          const { rows } = sections.find(({ status }) => status === info.status)!;
          const notes = info.notes.trim();
          const item: TablePlate = { order, plateId: plate.id, index, info };

          const group = [ plate.id, name, info.status, notes, canSend ].join('|');
          // In modifica ogni porzione ha la propria nota
          const key = (this.edit || this.splitKeys.has(group)) ? [ plate.id, order.id, index ].join('|') : group;
          const row = rows.find((row) => row.key === key);

          if(row == undefined)
            rows.push({ key, name, notes, canSend, soldOut, items: [ item ] });
          else
            row.items.push(item);
        });
      }
    }

    return sections.filter(({ rows }) => rows.length > 0);
  }

  /**
   * Divide una riga nelle singole porzioni, per gestirle una alla volta
   */
  split({ key }: Row) {
    this.splitKeys.add(key);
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
      await this.user.api('PATCH', 'table/' + this.table.id, { body: { ...this.table, id: undefined, groups: undefined } });
    } catch (exception) {
      await this.showError(exception);
    }
  }

  async saveGroup(group: Group) {
    try {
      // Aggiorno il gruppo
      await this.user.api('PATCH', 'group/' + group.id, { body: { ...group, id: undefined, orders: undefined } });
    } catch (exception) {
      await this.showError(exception);
    }
  }

  /**
   * Controlla se un ordine può essere inviato alla cucina
   */
  canSend(order: Order): boolean {
    return !this.data.settings.paymentRequired || this.data.getDue(order) === 0;
  }

  async setStatus({ items }: Row, status: PlateStatus) {
    this.saving = true;

    try {
      // Le porzioni uguali possono appartenere a più ordini
      for(const order of new Set(items.map(({ order }) => order))) {
        const body = { status, items: items.filter((item) => item.order === order).map(({ plateId, index }) => ({ plateId, index })) };

        // Cambio lo stato e aggiorno l'ordine con la risposta
        this.data.onOrderEdit(await this.user.api('PATCH', 'order/' + order.id + '/status', { body }));
      }
    } catch (exception) {
      await this.showError(exception);
    } finally {
      this.saving = false;
    }
  }

  /**
   * Sostituisce o toglie le porzioni finite in cucina, e indica come viene restituita la differenza
   */
  async replace({ name, notes, items }: Row) {
    const modal = await this.modalCtrl.create({
      component: ReplacePlateComponent,
      componentProps: { name, notes, items: items.map(({ order, plateId, index }): ReplacedItem => ({ orderId: order.id, plateId, index })) },
      cssClass: 'sheet',
      // Alla chiusura vanno sempre mostrati gli importi da comunicare al cliente
      backdropDismiss: false
    });

    await modal.present();

    const { data } = await modal.onDidDismiss<{ refunded: number, credits: { [orderId: number]: number } }>();

    if(data == undefined)
      return;

    const messages: string[] = [];

    if(data.refunded > 0)
      messages.push(`${this.language.get('Refunded online (simulated)')}: ${this.language.formatPrice(data.refunded)}.`);

    for(const [ orderId, credit ] of Object.entries(data.credits))
      if(credit > 0)
        messages.push(`${this.language.get('To collect at the cash desk')}: ${this.language.formatPrice(credit)} (${this.language.get('Order number').toLowerCase()} ${orderId}). ${this.language.get('Tell the customer to stop by after dinner, with the receipt or the order number.')}`);

    if(messages.length === 0)
      return;

    const alert = await this.alert.create({
      header: this.language.get('Tell the customer'),
      message: messages.join(' '),
      mode: 'ios',
      buttons: [ { text: this.language.get('Ok') } ]
    });

    await alert.present();
  }

  async saveNotes({ order, plateId, index, info }: TablePlate) {
    // Fuori dalla modalità modifica le note sono in sola lettura
    if(!this.edit)
      return;

    try {
      // Aggiorno solo la nota, perché nel frattempo il cliente potrebbe aver aggiunto dei piatti
      await this.user.api('PATCH', 'order/' + order.id + '/notes', { body: { plateId, index, notes: info.notes } });
    } catch (exception) {
      await this.showError(exception);
    }
  }


  async deleteGroup(group: Group) {
    const credit = this.data.getCredit(...group.orders);

    const alert = await this.alert.create({
      message: this.language.get('Are you sure to delete the group') + ' "' + group.name + '"?' + ((credit > 0) ? ` ${this.language.get('Remind the customer to collect at the cash desk')}: ${this.language.formatPrice(credit)}.` : ''),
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

          // Rimuovo il gruppo
          this.table.groups = this.table.groups.filter(({ id }) => id !== group.id);
        } catch (exception) {
          await this.showError(exception);
        }
      }
    );

    await alert.present();
  }


  private async showError(exception: unknown) {
    const toast = await this.toast.create({
      message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
      duration: 1500,
      color: 'danger'
    });

    await toast.present();
  }

}
