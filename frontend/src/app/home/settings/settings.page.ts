import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';
import { Settings } from 'src/models';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-settings',
    templateUrl: './settings.page.html',
    styleUrls: ['./settings.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class SettingsPage {
  // Copia modificabile delle impostazioni attuali
  settings: Settings = { ...this.data.settings };
  saving: boolean = false;

  // Giorno da aggiungere
  day: string = '';

  constructor(private alert: AlertController,
              private toast: ToastController,
              private data: DataService,
              public language: LanguageService,
              private user: UserService) { }

  ionViewWillEnter() {
    this.settings = { ...this.data.settings };
  }


  addDay() {
    if(this.day && !this.settings.days.includes(this.day))
      this.settings.days = [ ...this.settings.days, this.day ].sort();

    this.day = '';
  }

  removeDay(day: string) {
    this.settings.days = this.settings.days.filter((current) => current !== day);
  }

  async save() {
    this.saving = true;

    try {
      if(this.data.settings.bookingsEnabled && !this.settings.bookingsEnabled && !await this.confirmBookings())
        return;

      this.data.settings = await this.user.api('PATCH', 'settings', { body: this.settings });
      this.settings = { ...this.data.settings };

      await this.showMessage('Settings saved', 'success');
    } catch (exception) {
      await this.showMessage((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later', 'danger');
    } finally {
      this.saving = false;
    }
  }

  /**
   * Prima di disattivare le prenotazioni, avvisa se ce ne sono di future
   */
  private async confirmBookings(): Promise<boolean> {
    const { count }: { count: number } = await this.user.api('GET', 'booking/upcoming');

    if(count === 0)
      return true;

    const alert = await this.alert.create({
      header: this.language.get('Stop accepting bookings?'),
      subHeader: `${this.language.get('Upcoming bookings')}: ${count}`,
      message: this.language.get('They will not be cancelled and the customers will not be notified, but nobody will see them and their tables will not be kept free. They will be back if you accept bookings again.'),
      mode: 'ios',
      buttons: [
        { role: 'cancel', text: this.language.get('Cancel') },
        { role: 'destructive', text: this.language.get('Stop accepting') }
      ]
    });

    await alert.present();

    return (await alert.onDidDismiss()).role === 'destructive';
  }

  private async showMessage(message: string, color: string) {
    const toast = await this.toast.create({ message: this.language.get(message), duration: 1500, color });

    await toast.present();
  }
}
