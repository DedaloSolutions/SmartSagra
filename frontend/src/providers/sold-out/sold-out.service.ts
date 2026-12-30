import { Injectable } from '@angular/core';
import { AlertController } from '@ionic/angular';
import { PlateAmount } from 'src/models';
import { DataService } from '../data/data.service';
import { LanguageService } from '../language/language.service';
import { RestException } from '../user/RestException';

/**
 * Impedisce di confermare un ordine che contiene piatti esauriti nel frattempo
 */
@Injectable({
  providedIn: 'root'
})
export class SoldOutService {

  constructor(private alert: AlertController,
              private data: DataService,
              private language: LanguageService) { }

  /**
   * Se ci sono piatti esauriti, avvisa e propone di toglierli dall'elenco ricevuto
   * @returns True se l'ordine conteneva piatti esauriti: in quel caso il totale va controllato di nuovo prima di confermare
   */
  async check(plates: PlateAmount[]): Promise<boolean> {
    const soldOut = plates.filter((plate) => this.data.getOrderedPlate(plate).soldOut);

    if(soldOut.length === 0)
      return false;

    const alert = await this.alert.create({
      header: this.language.get((soldOut.length === 1) ? 'Plate sold out' : 'Plates sold out'),
      subHeader: soldOut.map((plate) => `${plate.amount} × ${this.data.getOrderedPlate(plate).name}`).join(', '),
      message: this.language.get('To continue you have to remove what is sold out from the order.'),
      mode: 'ios',
      backdropDismiss: false,
      buttons: [
        { role: 'cancel', text: this.language.get('Back') },
        { role: 'destructive', text: this.language.get('Remove from the order') }
      ]
    });

    await alert.present();

    if((await alert.onDidDismiss()).role === 'destructive')
      // L'array è lo stesso mostrato nella pagina
      for(const plate of soldOut)
        if(plates.includes(plate))
          plates.splice(plates.indexOf(plate), 1);

    return true;
  }

  /**
   * Gestisce un ordine rifiutato dal server perché un piatto è appena finito
   * @returns False se l'errore è un altro
   */
  async handle(exception: unknown, plates: PlateAmount[]): Promise<boolean> {
    const ids: number[] | undefined = (exception instanceof RestException) ? exception.info?.platesId : undefined;

    if(ids == undefined)
      return false;

    // L'aggiornamento in tempo reale potrebbe non essere ancora arrivato
    this.data.plates = this.data.plates.map((plate) => ids.includes(plate.id) ? { ...plate, soldOut: true } : plate);

    return await this.check(plates);
  }
}
