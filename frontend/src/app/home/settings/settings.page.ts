import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ToastController } from '@ionic/angular';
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

  constructor(private toast: ToastController,
              private data: DataService,
              public language: LanguageService,
              private user: UserService) { }

  ionViewWillEnter() {
    this.settings = { ...this.data.settings };
  }


  async save() {
    this.saving = true;

    try {
      this.data.settings = await this.user.api('PATCH', 'settings', { body: this.settings });
      this.settings = { ...this.data.settings };

      await this.showMessage('Settings saved', 'success');
    } catch (exception) {
      await this.showMessage((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later', 'danger');
    } finally {
      this.saving = false;
    }
  }

  private async showMessage(message: string, color: string) {
    const toast = await this.toast.create({ message: this.language.get(message), duration: 1500, color });

    await toast.present();
  }
}
