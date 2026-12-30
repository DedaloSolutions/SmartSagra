import { HttpClient, HttpErrorResponse, HttpEventType, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, retry, throwError, timer } from 'rxjs';
import { User } from 'src/models';
import { RestException } from './RestException';
import { AlertController, ToastController } from '@ionic/angular';
import { LanguageService } from '../language/language.service';
import { RequestOptions } from './RequestOptions';
import type { Socket } from 'socket.io-client';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { Router } from '@angular/router';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Haptics } from '@capacitor/haptics';
import { Setting } from './models';
import { io } from './connection';
import { DataService } from '../data/data.service';

// Definito nel progetto Android, in LocalNetworkPlugin.java
const LocalNetwork = registerPlugin<{ requestPermissions(): Promise<unknown> }>('LocalNetwork');

@Injectable({
  providedIn: 'root'
})
export class UserService {
  // Nell'app installata lo sceglie l'utente, altrimenti è letto da assets/config.json: così può cambiare senza ricompilare
  private serverUrl: string = '';
  
  public data?: { user: User, accessToken: string, refreshToken: string };
  public uuid?: string;

  public socket?: Socket;

  constructor(private alert: AlertController,
              private toast: ToastController,
              private router: Router,
              private http: HttpClient,
              private language: LanguageService,
              private dataService: DataService) { }


  /**
   * Carica l'indirizzo del server. Se non è indicato, è lo stesso computer da cui è stata aperta l'app, sulla porta 8080.
   * L'app installata non è aperta da un computer: senza indirizzo, va chiesto all'utente
   */
  async loadConfig(): Promise<void> {
    let serverUrl: unknown;

    try {
      serverUrl = (await (await fetch('assets/config.json', { cache: 'no-cache' })).json()).serverUrl;
    } catch (exception) {
      console.warn('assets/config.json non è valido: uso l\'indirizzo predefinito', exception);
    }

    this.serverUrl = (typeof serverUrl === 'string' && serverUrl.trim().length > 0) ? serverUrl.trim() : '';

    if(!this.installed) {
      this.serverUrl ||= `${location.protocol}//${location.hostname}:8080`;
      return;
    }

    this.serverUrl = (await Setting.get<string>('serverUrl')).value ?? this.serverUrl;

    if(this.hasServer)
      await this.requestLocalNetwork();
  }

  /**
   * Indica se è l'app installata, invece del sito aperto nel browser
   */
  get installed(): boolean {
    return Capacitor.isNativePlatform();
  }

  get hasServer(): boolean {
    return this.serverUrl.length > 0;
  }

  get serverAddress(): string {
    return this.serverUrl;
  }

  /**
   * Cambia il server dell'app installata, dopo aver controllato che risponda
   * @param address L'indirizzo scritto dall'utente: senza protocollo e porta sono usati http e 8080
   * @throws Un errore con il messaggio da mostrare
   */
  async setServer(address: string): Promise<void> {
    const text = address.trim().replace(/\/+$/, '');
    let url: URL;

    // Alcuni browser accettano gli spazi nel nome di un server
    if(/\s/.test(text))
      throw new Error('Invalid address');

    try {
      url = new URL(/^https?:\/\//i.test(text) ? text : 'http://' + text);
    } catch {
      throw new Error('Invalid address');
    }

    if(text === url.host && url.port === '')
      url.port = '8080';

    const serverUrl = url.origin + url.pathname.replace(/\/$/, '');

    await this.requestLocalNetwork();

    try {
      // Una risposta con gli utenti di prova, anche vuota, arriva solo da un server di SmartSagra
      const { accounts } = await (await fetch(serverUrl + '/demo', { signal: AbortSignal.timeout(8000) })).json();

      if(!Array.isArray(accounts))
        throw new Error();
    } catch {
      throw new Error('Server not found: check the address and that the phone is on the same network.');
    }

    // Un altro server non conosce questo dispositivo
    if(serverUrl !== this.serverUrl) {
      this.uuid = undefined;
      await new Setting('uuid', null).set();
      await new Setting('refreshToken', null).set();
    }

    this.serverUrl = serverUrl;
    await new Setting('serverUrl', serverUrl).set();
  }

  /**
   * Chiede il permesso di usare la rete locale, necessario da Android 17
   */
  private async requestLocalNetwork(): Promise<void> {
    try {
      await LocalNetwork.requestPermissions();
    } catch (exception) {
      console.warn('Permesso per la rete locale non richiesto', exception);
    }
  }

  /**
   * Ottiene il dominio completo, che termina con /
   */
  get fullDomain(): string {
    return this.serverUrl + (this.serverUrl.endsWith('/') ? '' : '/');
  }

  /**
   * Ottiene solo il dominio, senza il percorso, che termina con /
   */
  get domain(): string {
    return this.fullDomain.substring(0, this.fullDomain.indexOf('/', this.fullDomain.indexOf('//') + 2) + 1);
  }

  /**
   * Ottiene solo il percorso, dopo il dominio, che termina con /
   */
  get path(): string {
    return this.fullDomain.substring(this.domain.length);
  }
  

  /**
   * Ottiene l'url della pagina iniziale
   */
  get homePage(): string {
    if(this.data == undefined)
      return '/login';

    if(this.data.user.role === 'Cashier')
      return '/home/cash-register';

    if(this.data.user.role === 'Receptionist')
      return '/home/tables';

    if(this.data.user.role === 'Waiter')
      return '/home/table/' + (this.dataService.tables[0]?.id ?? 0);

    if(this.data.user.role === 'Cook')
      return '/home/kitchen';

    if(this.data.user.role === 'Administrator')
      return '/home/users';

    return '/home';
  }


  /**
   * Esegue il login attraverso le credenziali e reindirizza l'utente alla homepage
   * @param credentials Le credenziali con il quale effettuare il login
   */
  public async loginByCredentials(credentials: { email: string, password: string, newPassword?: string }) {
    // Effettuo il login
    const { user, accessToken, refreshToken, uuid }: { user: User, accessToken: string, refreshToken: string, uuid: string } = await this.api('POST', 'user/login', {
      body: credentials,
      retryWhenUnauthorized: false      
    });

    // Salvo i dati d'accesso
    this.data = { user, accessToken, refreshToken };
    this.uuid = uuid;

    // Salvo l'uuid
    await new Setting('uuid', this.uuid).set();

    // Salvo il refresh token
    await new Setting('refreshToken', this.data.refreshToken).set();

    // Connetto il websocket
    this.connectWebsocket();

    // Effettuo le operazioni dopo il login
    await this.postLogin();

    // Navigo verso l'home page
    await this.router.navigateByUrl(this.homePage);
  }

  /**
   * Tenta il login attraverso il refresh token salvato
   * @returns True per operazione avvenuta con successo, altrimenti false
   */
  public async loginByToken(): Promise<boolean> {
    // L'app installata potrebbe non avere ancora un server
    if(!this.hasServer)
      return false;

    // Ottengo l'uuid del dispositivo
    const { value: uuid } = await Setting.get<string>('uuid');

    // Se è presente, lo inserisco nell'istanza corrente
    if(uuid !== null)
      this.uuid = uuid;

    try {
      // Tento il login: ottengo il refresh token dallo storage
      const { value: refreshToken } = await Setting.get<string>('refreshToken');

      // Se non c'è, restituisco false
      if(refreshToken === null)
        return false;
      
      // Ottengo l'utente
      const user: User = await this.api('GET', 'user', { headers: { Authorization: 'Bearer ' + refreshToken }, retryWhenUnauthorized: false });

      // Ottengo l'access token
      const { accessToken }: { accessToken: string } = await this.api('POST', 'user/accessToken', { headers: { Authorization: 'Bearer ' + refreshToken }, retryWhenUnauthorized: false });

      // Salvo tutto nell'istanza dell'UserService
      this.data = { user, accessToken, refreshToken };


      // Connetto il websocket
      this.connectWebsocket();

      // Effettuo le operazioni dopo il login
      await this.postLogin();
    } catch (exception) {
      // Ignoro l'eccezione e restituisco false
      return false;
    }

    // Se arrivo fin qui tutto è andato bene: restituisco true
    return true;
  }

  /**
   * Effettua le operazioni successive ad un login avvenuto con successo
   */
  private async postLogin(): Promise<void> {
    // Carico i dati necessari al login
    await this.dataService.init(this);
  }

  /**
   * Esegue il logout e reindirizza l'utente alla pagina di login
   */
  public logout = async (): Promise<void> => {
    // Creo un'alert per chiedere conferma
    const alert = await this.alert.create({
      header: this.language.get('Do you really want to logout?'),
      mode:  'ios',
      buttons: [
        { role: 'dismiss', text: this.language.get('No') },
        { role: 'confirm', text: this.language.get('Yes') }
      ]
    });

    // Aggiungo la funzione di callback
    alert.onDidDismiss().then(
      async ({ role }) => {
        // Se è stato premuto il tasto di conferma
        if(role === 'confirm') {
          try {
            if(this.data == undefined)
              throw new Error('The user is not logged');

            // Eseguo il logout
            await this.api('POST', 'user/logout', { headers: { Authorization: 'Bearer ' + this.data.refreshToken } });

            // Elimino il refresh token
            await new Setting('refreshToken', null).set();

            // Rimuovo i dati dell'utente
            delete this.data;

            // Elimino le cache delle immagini profilo
            UserAvatarComponent.clearCache();

            // Richiamo la funzione per le operazioni successive al logout
            await this.postLogout();

            // Disconnetto il websocket
            this.disconnectWebsocket();

            // Reindirizzo l'utente al login
            await this.router.navigateByUrl('/login');
          } catch (exception) {
            // Altrimenti mostro un messaggio d'errore
            (await this.toast.create({ message: this.language.get('Impossible to logout, try again later'), duration: 1500 })).present();
          }
        }
      }
    )

    // Mostro l'alert di conferma
    alert.present();
  }

  /**
   * Effettua le operazioni successive ad un logout avvenuto con successo
   */
  private async postLogout(): Promise<void> {
    // Rimuovo gli handler asincroni al logout
    await this.dataService.destroy(this);
  }

  
  /**
   * Reindirizza l'utente alla pagina di login quando la sessione è scaduta
   */
  private async onSessionExpired(): Promise<void> {
    // Più richieste possono fallire insieme: eseguo le operazioni una volta sola
    if(this.data == undefined)
      return;

    await this.clearSession();
    await this.router.navigateByUrl('/login');
  }

  /**
   * Rimuove i dati di una sessione già chiusa dal server
   */
  public async clearSession(): Promise<void> {
    if(this.data == undefined)
      return;

    delete this.data;
    await new Setting('refreshToken', null).set();

    UserAvatarComponent.clearCache();
    await this.postLogout();
    this.disconnectWebsocket();
  }

  /**
   * Effettua la connessione con il websocket
   */
  public connectWebsocket(): void {
    // Connetto il websocket
    this.socket = io(this.domain, {
      transports: ["websocket"],
      auth: {
        refreshToken: this.data?.refreshToken,
        uuid: this.uuid
      }
    });

    // Avviso il cameriere quando può ritirare dei piatti
    this.socket.on('plate:ready', this.onPlateReady);
    this.socket.on('plate:unavailable', this.onPlateUnavailable);
  }

  private onPlateReady = async ({ table, group, plates }: { table: string, group: string, plates: string[] }) => {
    const names = this.groupNames(plates);

    // Vibro, se il dispositivo lo permette
    Haptics.vibrate().catch(() => {});

    const toast = await this.toast.create({
      header: `${this.language.get('Ready')}: ${table}, ${group}`,
      message: names.join(', '),
      position: 'top',
      color: 'success',
      duration: 8000,
      buttons: [ { icon: 'close', role: 'cancel' } ]
    });

    await toast.present();
  }

  private onPlateUnavailable = async ({ tableId, table, group, plates }: { tableId?: number, table: string, group: string, plates: string[] }) => {
    Haptics.vibrate().catch(() => {});

    // Resta visibile finché il cameriere non la chiude, perché il cliente sta aspettando
    const toast = await this.toast.create({
      header: `${this.language.get('Ran out')}: ${table}, ${group}`,
      message: `${this.groupNames(plates).join(', ')}. ${this.language.get('Ask the customer what to replace it with.')}`,
      position: 'top',
      color: 'danger',
      buttons: [
        { text: this.language.get('Go to the table'), handler: () => { this.router.navigateByUrl('/home/table/' + tableId); } },
        { icon: 'close', role: 'cancel' }
      ]
    });

    await toast.present();
  }

  /**
   * Raggruppa i piatti uguali
   */
  private groupNames(plates: string[]): string[] {
    return [ ...new Set(plates) ].map((name) => `${plates.filter((plate) => plate === name).length} × ${name}`);
  }

  /**
   * Disconnette il websocket, se presente
   */
  public disconnectWebsocket(): void {
    // Verifico che sia presente il websocket
    if(this.socket == undefined)
      return;

    // Disconnetto il websocket
    this.socket.disconnect();
  }
  

  /**
   * Esegue una chiamata API
   * @param method Il metodo HTTP su cui eseguire la richiesta
   * @param url L'url, senza lo slash iniziale, del controller e dell'eventuale url
   * @param options Le opzioni per la richiesta come query, body, headers
   * @return Un'oggetto convertito dal JSON se options.blob è false, altrimenti un Blob della risposta
   */
  async api<T = any>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, options?: RequestOptions | { blob: false }): Promise<T>;
  async api(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, options?: RequestOptions | { blob: true }): Promise<Blob>;
  async api<T = any>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, options: RequestOptions = {}): Promise<T> {
    // Costruisco l'url: inserisco l'url delle API
    let urlStr = this.fullDomain + url;
 
    // Se presente, inserisco una stringa di parametri
    if(options.query != undefined) {
      const queryParams: string[] = [];

      for (const key in options.query) {
          const value = options.query[key];

          if(Array.isArray(value)) {
            for(const val of value)
              queryParams.push(`${encodeURIComponent(key)}[]=${encodeURIComponent(val)}`);
          } else
            queryParams.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
      }
    
      if(queryParams.length > 0)
        urlStr = urlStr + '?' + queryParams.join('&');
    }

    // Se non presente, inserisco l'access token
    if(this.data != undefined && options.headers?.['Authorization'] == undefined) {
      // Se non presenti, inizializzo l'header
      if(options.headers == undefined)
        options.headers = {};

      options.headers['Authorization'] = 'Bearer ' + this.data.accessToken;
    }

    if(this.uuid) {
      // Se non presenti, inizializzo l'header
      if(options.headers == undefined)
        options.headers = {};

      options.headers['uuid'] = this.uuid;
    }
    

    // Indico la lingua scelta, usata dal server nelle email
    options.headers = { ...options.headers, 'Accept-Language': this.language.getLanguage() };

    // Eseguo la richiesta
    let observable: Observable<HttpResponse<any>> | undefined = undefined;
   
    switch(method) {
      case 'GET': {
        observable = this.http.get(urlStr, { headers: options.headers, observe: 'response', reportProgress: true, responseType: (options.blob ? 'arraybuffer' : 'json') as any }).pipe(
          // Una lettura rimasta senza risposta si può ripetere senza conseguenze: succede quando cambia la rete
          retry({ count: 2, delay: (error, attempt) => (error.status === 0) ? timer(attempt * 700) : throwError(() => error) })
        );
        break;
      }

      case 'POST': {
        observable = this.http.post(urlStr, options.body, { headers: options.headers, observe: 'response', reportProgress: true, responseType: (options.blob ? 'arraybuffer' : 'json') as any });
        break;
      }

      case 'PUT': {
        observable = this.http.put(urlStr, options.body, { headers: options.headers, observe: 'response', reportProgress: true, responseType: (options.blob ? 'arraybuffer' : 'json') as any });
        break;
      }

      case 'PATCH': {
        observable = this.http.patch(urlStr, options.body, { headers: options.headers, observe: 'response', reportProgress: true, responseType: (options.blob ? 'arraybuffer' : 'json') as any });
        break;
      }

      case 'DELETE': {
        observable = this.http.delete(urlStr, { headers: options.headers, observe: 'response', reportProgress: true, responseType: (options.blob ? 'arraybuffer' : 'json') as any });
        break;
      }
    }

    return new Promise<T>(
      (resolve, reject) => {
        // Eseguo la richiesta
        const subscription = observable!.subscribe({
          next(event) {
            switch(event.type as HttpEventType.UploadProgress | HttpEventType.Response) {
              case HttpEventType.UploadProgress: {
                if(options.uploadProgress != undefined)
                  options.uploadProgress(Math.round((100 * (event as any).loaded) / (event as any).total))
                
                break;
              }

              case HttpEventType.Response: {
                // Se è presente, richiamo il callback per l'upload
                if(options.uploadProgress != undefined)
                  options.uploadProgress(100);
                
                // Termino la promise
                if(options.blob) {
                  resolve(new Blob([ event.body ] as any[], { type: event.headers.get('Content-Type')! }) as any);
                } else
                  resolve(event.body as any);
                
                break;
              }
            }
          },
          error: async (exception) => {
            try {
              if(exception.error instanceof ArrayBuffer) {
                const t = new TextDecoder().decode(exception.error);
                exception.error = JSON.parse(t);
              }
            } catch (exception) {
              // Ignoro l'eccezione
            }

            // Se ho i dati di accesso e l'eccezione è di tipo 401 per l'access token non più valido
            // E tra le opzioni non è esplicitamente indicato di non riprovare
            if((exception instanceof HttpErrorResponse && exception.error?.message === 'Invalid token') && options.retryWhenUnauthorized !== false) {
              // Ottengo un nuovo access token
              let response: { accessToken: string } | null = null;

              try {
                if(this.data !== undefined)
                  response = await this.api('POST', 'user/accessToken', { headers: { Authorization: 'Bearer ' + this.data.refreshToken }, retryWhenUnauthorized: false });
              } catch (exception) {
                // Se anche la sessione è scaduta, riporto l'utente al login
                if(exception instanceof RestException && exception.status === 401)
                  await this.onSessionExpired();
              }
              
              if(response === null) {
                reject(new RestException(401, 'Invalid access token'));
                return;
              }

              this.data!.accessToken = response.accessToken;

              // Elimino dagli headers l'access token precedente
              delete options.headers?.['Authorization'];

              // Ripeto la richiesta
              this.api(method, url, { ...options, retryWhenUnauthorized: false }).then(resolve, reject);

              // Esco dalla funzione
              return;
            }

            // Casto l'eccezione in RestException, se possibile
            if(exception instanceof HttpErrorResponse && exception.error?.message !== undefined)
              exception = new RestException(exception.status, exception.error.message, exception.error.field, { ...exception.error, message: undefined, field: undefined });

            // Se devo forzare il cast in RestException
            if(options.castException !== false && !(exception instanceof RestException))
              exception = new RestException(500, 'Unknown error, retry again later');

            // Se devo mostrare il messaggio di errore
            if(options.showErrorToast === true)
              // Mostro un toast d'errore
              if('message' in (<any> exception))
                (await this.toast.create({ message: this.language.get((<any> exception).message), color: 'danger', duration: 1500 })).present();

            // Rimbalzo l'eccezione
            if(options.reject !== false)
              reject(exception);
            else
              resolve(null as T);
          }
        });

        // Se è specificata una funzione per annullare la richiesta
        if(options.abort !== undefined) {
          // La sovrascrivo
          const { abort } = options;

          options.abort = async () => {
            // Annullo la richiesta
            subscription.unsubscribe();

            // Richiamo la funzione originale
            await abort();
          }
        }
      }
    );
  }

}
