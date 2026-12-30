import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Platform } from '@ionic/angular';
import { UpdateService, UserService } from 'src/providers';

@Component({
    selector: 'app-root',
    templateUrl: 'app.component.html',
    styleUrls: ['app.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class AppComponent {
  constructor(platform: Platform, router: Router, user: UserService, update: UpdateService) {
    if(!Capacitor.isNativePlatform()) {
      update.watch();
      return;
    }

    // Dalla schermata iniziale il tasto Indietro di Android chiude l'app. Le finestre aperte hanno la precedenza
    platform.backButton.subscribeWithPriority(1, (processNextHandler) => {
      if(router.url === user.homePage)
        App.exitApp();
      else
        processNextHandler();
    });
  }
}
