import { HttpClient, HttpErrorResponse, HttpEventType, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Category, LocalUser, Order, Plate, User } from 'src/models';
import { RestException } from './RestException';
import { AlertController, ToastController } from '@ionic/angular';
import { LanguageService } from '../language/language.service';
import { RequestOptions } from './RequestOptions';
import { Socket, io } from 'socket.io-client';
import { UserAvatarComponent } from 'src/custom/components/user-avatar/user-avatar.component';
import { Router } from '@angular/router';
import { Setting } from './models';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly unformattedDomain: string =  'https://cot.inovamed.ikinova.it/api';
  
  public data?: { user: User, accessToken: string, refreshToken: string };
  public uuid?: string;

  public socket?: Socket;


  categories: Category[] = [
    { id: 1, name: 'Antipasti / Coperto' },
    { id: 2, name: 'Primi Piatti' },
    { id: 3, name: 'Secondi Piatti' },
    { id: 4, name: 'Contorni' },
    { id: 5, name: 'Dolci' },
    { id: 6, name: 'Bevande - Acqua' },
    { id: 7, name: 'Bevande - Vino al calice' },
    { id: 8, name: 'Bevande - Vini Bottiglia' }
  ]

  plates: Plate[] = [
    { id: 1, image: 'assets/images/plates/pane.jpg', name: 'Coperto', price: 1, categoryId: 1 },
  
    { id: 2, image: 'assets/images/plates/ragu.jpg', name: 'Tagliatelle al ragù', price: 6, categoryId: 2 },
    { id: 3, image: 'assets/images/plates/funghi.jpg', name: 'Tagliatelle ai funghi', price: 6, categoryId: 2 },
    { id: 4, image: 'assets/images/plates/lepre.jpg', name: 'Tagliatelle alla lepre', price: 6, categoryId: 2 },
    { id: 5, image: 'assets/images/plates/erbe.jpg', name: 'Tagliatelle alle erbe aromatiche', price: 6, categoryId: 2 },
  
    { id: 6, image: 'assets/images/plates/salsiccia.jpg', name: 'Salsiccia alla piastra', price: 6, categoryId: 3 },
    { id: 7, image: 'assets/images/plates/braciola.jpg', name: 'Braciola', price: 6, categoryId: 3 },
    { id: 8, image: 'assets/images/plates/galletto.jpg', name: 'Galletto alla piastra', price: 7, categoryId: 3 },
    { id: 9, image: 'assets/images/plates/coniglio.jpg', name: 'Coniglio alla cremolinese', price: 8, categoryId: 3 },
  
    { id: 10, image: 'assets/images/plates/patatine.jpg', name: 'Patatine fritte', price: 3, categoryId: 4 },
    { id: 11, image: 'assets/images/plates/peperonata.jpg', name: 'Peperonata', price: 1.5, categoryId: 4 },
    { id: 12, image: 'assets/images/plates/robiola.jpg', name: 'Robiola di Roccaverano', price: 3, categoryId: 4 },
  
    { id: 13, image: 'assets/images/plates/crostata.jpg', name: 'Crostata', price: 3, categoryId: 5 },
    { id: 14, image: 'assets/images/plates/torta.jpg', name: 'Torta di nocciole', price: 3, categoryId: 5 },
    { id: 15, image: 'assets/images/plates/bunet.jpg', name: 'Bunet', price: 2, categoryId: 5 },
  
    { id: 16, image: 'assets/images/plates/bottiglia.jpg', name: 'Acqua naturale', price: 1.5, categoryId: 6 },
    { id: 17, image: 'assets/images/plates/bottiglia.jpg', name: 'Acqua frizzante', price: 1.5, categoryId: 6 },
  
    { id: 18, image: 'assets/images/plates/vino-rosso.jpg', name: 'Vino Cortese', price: 6, categoryId: 7 },
    { id: 19, image: 'assets/images/plates/vino-bianco.jpg', name: 'Vino Rosato', price: 6, categoryId: 7 },
  
    { id: 20, image: 'assets/images/plates/bottiglia-vino.jpg', name: 'Vino Dolcetto DOC "Benzo Oscar"', price: 7, categoryId: 8 },
    { id: 21, image: 'assets/images/plates/bottiglia-vino.jpg', name: 'Vino Dolcetto DOC "Cavanna"', price: 7, categoryId: 8 },
    { id: 22, image: 'assets/images/plates/bottiglia-vino.jpg', name: 'Vino Dolcetto DOC "Tenuta Elena"', price: 7, categoryId: 8 },
    { id: 23, image: 'assets/images/plates/bottiglia-vino.jpg', name: 'Vino Dolcetto DOC "La Valletta"', price: 7, categoryId: 8 },
    { id: 24, image: 'assets/images/plates/bottiglia-vino.jpg', name: 'Vino Dolcetto DOC "Munein"', price: 7, categoryId: 8 }
  ];

  orders: Order[] = [
    {
      id: 0,
      createdAt: new Date().toISOString(),
      plates: []
    }
  ]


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

    if(this.data.user.role === 'Operator')
      return '/dashboard';

    if(this.data.user.role === 'SupportCardioTO')
      return '/dashboard';

    return '/dashboard/patients/' + this.data.user.id;
  }


  /**
   * Esegue il login attraverso le credenziali e reindirizza l'utente alla homepage
   * @param credentials Le credenziali con il quale effettuare il login
   */
  public async loginByCredentials(credentials: { username: string, password: string, newPassword?: string, role?: string, token?: string, resendOtp?: boolean }) {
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
    
    // Navigo verso l'home page
    await this.router.navigateByUrl(this.homePage);


    // Connetto il websocket
    this.connectWebsocket();


    // Inizializzo l'utente loggato per tenerlo in memoria al prossimo accesso
    const previousUser: LocalUser = {
      name: this.data.user.profile.name,
      surname: this.data.user.profile.surname,
      username: this.data.user.profile.username
    }

    // Ottengo l'url dell'immagine dell'utente appena loggato
    const url = await UserAvatarComponent.getUrl(this, this.data.user.id);

    // Se è presente l'url
    if(url !== null)
      // La converto in base64
      previousUser.image = await UserAvatarComponent.urlToBase64(url);
    
    // Salvo l'utente loggato per i futuri accessi
    await new Setting('previousUser', previousUser).set();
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
    } catch (exception) {
      // Ignoro l'eccezione e restituisco false
      return false;
    }

    // Se arrivo fin qui tutto è andato bene: restituisco true
    return true;
  }

  /**
   * Esegue il logout e reindirizza l'utente alla pagina di login
   */
  public async logout(): Promise<void> {
    // Creo un'alert per chiedere conferma
    const alert = await this.alert.create({
      message: this.language.get('Do you really want to logout?'),
      buttons: [
        { role: 'dismiss', text: this.language.get('No') },
        { role: 'confirm', text: this.language.get('Yes') }
      ]
    });

    // Aggiungo la funzione di callback
    alert.onDidDismiss().then(
      async (data) => {
        // Se è stato premuto il tasto di conferma
        if(data.role === 'confirm') {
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
