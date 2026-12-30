import { APP_INITIALIZER, LOCALE_ID, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouteReuseStrategy } from '@angular/router';

import { IonicModule, IonicRouteStrategy } from '@ionic/angular';

import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { LanguageService, UserService } from 'src/providers';
import { connectionProviders } from 'src/providers/user/connection';


import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';  // Italian locale

registerLocaleData(localeIt);


@NgModule({
  declarations: [AppComponent],
  imports: [
    BrowserModule,
    // Le animazioni si disattivano se l'utente le ha ridotte nel dispositivo
    IonicModule.forRoot({ animated: !matchMedia('(prefers-reduced-motion: reduce)').matches }),
    AppRoutingModule,
  ],
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideHttpClient(withXhr(), withInterceptorsFromDi()),
    ...connectionProviders,
    { provide: LOCALE_ID, useValue: 'it' },
    { 
      provide: APP_INITIALIZER,
      useFactory: (language: LanguageService, user: UserService) => async () => {
        // Carico il dizionario
        await language.initializeDictionary();

        // Carico l'indirizzo del server
        await user.loadConfig();

        // Tento il login attraverso il token salvato in memoria
        await user.loginByToken();
      },
      deps: [ LanguageService, UserService ],
      multi: true
    },
  ],
  bootstrap: [
    AppComponent
  ]
})
export class AppModule {}

