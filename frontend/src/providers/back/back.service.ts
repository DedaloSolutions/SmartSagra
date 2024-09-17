import { Injectable } from '@angular/core';
import { Platform } from '@ionic/angular';

@Injectable({
  providedIn: 'root'
})
export class BackService {
  private back?: () => void;
  private btn?: { onClick: (event: Event) => void };

  private previousBack?: () => void;
  private previousBtn?: { onClick: (event: Event) => void };

  public ignore: boolean = false;


  constructor(private platform: Platform) {
    // Inserisco l'handler associato al click del bottone hardware
    this.platform.backButton.subscribeWithPriority(100,
      () => {
        // Se c'è una funzione da richiamare, la richiamo
        if(this.back !== undefined && !this.ignore)
          this.back();
      }
    );
  }

  public call() {
    if(this.back != undefined)
      this.back();
  }

  public set(options: { handler: () => void, btn?: { onClick: (event: Event) => void } }) {
    // Se è presente un'handler per il tasto indietro
    if(this.back != undefined) {
      // Sposto l'handler nella variabile "previousBack"
      this.previousBack = this.back;

      // Se è presente un tasto indietro
      if(this.btn != undefined) {
        // Sposto il bottone nella variable "previousBtn"
        this.previousBtn = this.btn;

        // Ripulisco la variabile
        this.btn = undefined;
      }
    }


    // Se c'è un back button al quale associare la funzione
    if(options.btn != undefined) {
      // Salvo l'istanza del tasto indietro
      this.btn = options.btn;

      // Associo la funzione
      options.btn.onClick = () => {
        // Se c'è una funzione da richiamare, la richiamo
        if(this.back !== undefined && !this.ignore)
          this.back();
      };
    }

    // Salvo la funzione per utilizzarla alla pressione del tasto back
    this.back = options.handler;
  }

  public restore() {
    // Se non è presente un handler precedente
    if(this.previousBack == undefined)
      throw new Error('No previous back handler found');

    // Elimino l'handler corrente
    this.back = undefined;
    this.btn = undefined;

    // Imposto l'handler precedente come corrente
    this.set({
      handler: this.previousBack,
      btn: this.previousBtn
    });
  }

  public remove() {
    this.back = undefined;
  }
}
