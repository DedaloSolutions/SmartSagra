import { HttpClient, HttpErrorResponse, HttpEventType, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Category, Order, Plate, Table, User } from 'src/models';
import { RestException } from './RestException';
import { AlertController, ToastController } from '@ionic/angular';
import { LanguageService } from '../language/language.service';
import { RequestOptions } from './RequestOptions';
import { Socket, io } from 'socket.io-client';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { Router } from '@angular/router';
import { Setting } from './models';
import { GetPlateImagePipe } from 'src/custom/pipes/get-plate-image/get-plate-image.pipe';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly unformattedDomain: string = 'http://localhost:8080';
  
  public data?: { user: User, accessToken: string, refreshToken: string };
  public uuid?: string;

  public socket?: Socket;

  public readonly placeId: number = 1; // Id del piatto che rappresenta il coperto
  public currentOrder: Omit<Order, 'id' | 'createdAt'> = { plates: [] }; // Usato da User
  public plates: Plate[] = []; // Usato da User, Cashier, Waiter, Administrator
  public tables: Table[] = []; // Usato da Waiter


  constructor(private alert: AlertController,
              private toast: ToastController,
              private router: Router,
              private http: HttpClient,
              private language: LanguageService) { }

  /**
   * Ottiene il dominio completo, che termina con /
   */
  get fullDomain(): string {
    return this.unformattedDomain + (this.unformattedDomain.endsWith('/') ? '' : '/');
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
      return '/home/table/' + this.tables[0].id;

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
    // Ottengo i piatti
    this.plates = await this.api('GET', 'plate/list');

    // Aggiungo l'evento in caso di aggiunta, modifica o eliminazione di un piatto
    this.socket?.on('plate:add', this.onPlateAdd);
    this.socket?.on('plate:edit', this.onPlateEdit);
    this.socket?.on('plate:delete', this.onPlateDelete);

    // Se l'utente è un cameriere
    if(this.data!.user.role === 'Waiter')
      // Ottengo i tavoli
      this.tables = await this.api('GET', 'table/list');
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
    // Rimuovo gli eventi in caso di aggiunta, modifica o eliminazione di un piatto
    this.socket?.off('plate:add', this.onPlateAdd);
    this.socket?.off('plate:edit', this.onPlateEdit);
    this.socket?.off('plate:delete', this.onPlateDelete);
  }


  /**
   * Funzione richiamata dai websocket all'aggiunta di un piatto
   * @param plate Il nuovo piatto
   */
  private onPlateAdd = (plate: Plate) => {
    // Aggiungo il piatto all'array
    this.plates.push(plate);

    // Riassegno l'array dei piatti per aggiornare eventuali pipe
    this.plates = [ ...this.plates ];
  }

  /**
   * Funzione richiamata dai websocket alla modifica di un piatto
   * @param plate Il piatto modificato
   */
  private onPlateEdit = (plate: Plate) => {
    // Cerco il piatto nell'array
    const index = this.plates.findIndex(({ id }) => id === plate.id);

    if(index === -1)
      return;

    // Aggiorno il piatto
    this.plates[index] = plate;

    // Se è già stata caricata l'immagine
    if(GetPlateImagePipe.cache[plate.id] !== undefined)
      // Ottengo l'immagine del piatto
      this.api('GET', 'plate/' + plate.id + '/picture', { blob: true, reject: false }).then(
        (blob: Blob | null) => {
          // Controllo se ho ottenuto un blob
          if(blob === null)
            return;

          // Distruggo l'url precedente, se presente
          if(GetPlateImagePipe.cache[plate.id].value !== null)
            URL.revokeObjectURL(GetPlateImagePipe.cache[plate.id].value!);
          
          // Ottengo l'url dell'immagine
          const url = URL.createObjectURL(blob);

          // Aggiorno l'url
          GetPlateImagePipe.cache[plate.id].next(url);  
        }
      )

    // Riassegno l'array dei piatti per aggiornare eventuali pipe
    this.plates = [ ...this.plates ];
  }

  /**
   * Funzione richiamata dai websocket all'eliminazione di un piatto
   * @param plateId L'id del piatto eliminato
   */
  private onPlateDelete = (plateId: number) => {
    // Cerco il piatto nell'array
    const index = this.plates.findIndex(({ id }) => id === plateId);

    if(index === -1)
      return;

    // Rimuovo il piatto
    this.plates.splice(index, 1);

    // Riassegno l'array dei piatti per aggiornare eventuali pipe
    this.plates = [ ...this.plates ];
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
    

    // Eseguo la richiesta
    let observable: Observable<HttpResponse<any>> | undefined = undefined;
   
    switch(method) {
      case 'GET': {
        observable = this.http.get(urlStr, { headers: options.headers, observe: 'response', reportProgress: true, responseType: (options.blob ? 'arraybuffer' : 'json') as any });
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
              const response: { accessToken: string } | null = (this.data === undefined) ? null : await this.api('POST', 'user/accessToken', { headers: { Authorization: 'Bearer ' + this.data!.refreshToken }, reject: false, retryWhenUnauthorized: false });
              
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
