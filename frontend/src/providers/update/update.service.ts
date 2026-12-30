import { Injectable } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { LanguageService } from '../language/language.service';

const INTERVAL: number = 30000;

/**
 * Avvisa chi ha l'app aperta nel browser quando sul server ne arriva una nuova versione.
 * I file di quella precedente non esistono più, quindi le parti non ancora caricate non si aprirebbero
 */
@Injectable({
  providedIn: 'root'
})
export class UpdateService {
  private notified: boolean = false;

  constructor(private toast: ToastController,
              private language: LanguageService) { }

  watch(): void {
    setInterval(() => this.check(), INTERVAL);
    document.addEventListener('visibilitychange', () => this.check());
  }

  private async check(): Promise<void> {
    // Il nome del file principale cambia a ogni versione
    const current = document.querySelector('script[src*="main"]')?.getAttribute('src');

    if(this.notified || current == undefined || document.visibilityState !== 'visible')
      return;

    try {
      const response = await fetch('/index.html', { cache: 'no-cache' });
      const html = await response.text();

      if(this.notified || !response.ok || !html.includes('<app-root') || html.includes(current))
        return;
    } catch (exception) {
      // Senza connessione riprovo al prossimo controllo
      return;
    }

    this.notified = true;

    const toast = await this.toast.create({
      message: this.language.get('A new version is available: update to continue.'),
      position: 'top',
      color: 'warning',
      buttons: [ { text: this.language.get('Update'), handler: () => location.reload() } ]
    });

    await toast.present();
  }
}
