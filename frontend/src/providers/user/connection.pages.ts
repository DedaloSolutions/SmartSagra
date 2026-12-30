import { HTTP_INTERCEPTORS, HttpErrorResponse, HttpEvent, HttpHandler, HttpHeaders, HttpInterceptor, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injectable, Provider } from '@angular/core';
import { Observable } from 'rxjs';
import type { io as connect } from 'socket.io-client';

/**
 * Il collegamento con il server della demo per GitHub Pages, che gira in un worker del browser (cartella pages)
 */
export const inBrowser: boolean = true;

// Chrome per Android potrebbe non averlo: in quel caso ogni scheda ha la propria sagra
export const sharedByTabs: boolean = 'SharedWorker' in window;

type Message = { type: 'response', id: string, status: number, headers: { [name: string]: string }, body?: string | ArrayBuffer }
             | { type: 'event', id: string, name: string, data: unknown }
             | { type: 'connect' | 'disconnect', id: string };

const listeners = new Map<string, (message: Message) => void>();

// Il server si prepara mentre l'app si sta ancora caricando
const url = new URL('server/server.js', document.baseURI);
const port: Worker | MessagePort = sharedByTabs ? new SharedWorker(url).port : new Worker(url);
let listening: boolean = false;

function send(message: object): void {
  if(!listening) {
    listening = true;

    port.addEventListener('message', (event) => {
      const { data } = event as MessageEvent<Message>;
      listeners.get(data.id)?.(data);
    });

    if(port instanceof MessagePort)
      port.start();
  }

  port.postMessage(message);
}


// Ogni scheda ha il proprio accesso, così si possono provare più ruoli insieme
export const storage = {
  get: async ({ key }: { key: string }) => ({ value: sessionStorage.getItem(key) }),
  set: async ({ key, value }: { key: string, value: string }) => sessionStorage.setItem(key, value)
};


/**
 * Manda al worker le richieste HTTP
 */
@Injectable()
class WorkerInterceptor implements HttpInterceptor {
  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    // I file dell'app hanno un indirizzo relativo
    if(!/^https?:/.test(request.url))
      return next.handle(request);

    return new Observable((observer) => {
      const id = crypto.randomUUID();
      const { pathname, search } = new URL(request.urlWithParams);
      const { body } = request;
      const headers: { [name: string]: string } = { 'user-agent': navigator.userAgent };

      for(const name of request.headers.keys())
        headers[name.toLowerCase()] = request.headers.get(name)!;

      if(body instanceof FormData)
        headers['content-type'] = 'multipart/form-data';

      listeners.set(id, (message) => {
        listeners.delete(id);

        if(message.type !== 'response')
          return;

        const options = { status: message.status, headers: new HttpHeaders(message.headers), url: request.url };
        const content = this.read(message.body, request.responseType);

        if(message.status >= 400) {
          observer.error(new HttpErrorResponse({ ...options, error: content }));
          return;
        }

        observer.next(new HttpResponse({ ...options, body: content }));
        observer.complete();
      });

      send({
        type: 'request', id, method: request.method, url: pathname + search, headers,
        // I moduli non si possono passare interi a un worker
        ...(body instanceof FormData) ? { form: [ ...body.entries() ] } : { body }
      });

      return () => listeners.delete(id);
    });
  }

  private read(body: string | ArrayBuffer | undefined, responseType: string): unknown {
    if(responseType === 'arraybuffer')
      return (typeof body === 'string') ? new TextEncoder().encode(body).buffer : body;

    return (typeof body === 'string') ? JSON.parse(body) : null;
  }
}

export const connectionProviders: Provider[] = [ { provide: HTTP_INTERCEPTORS, useClass: WorkerInterceptor, multi: true } ];


/**
 * La parte del client di Socket.IO usata dall'app
 */
class WorkerSocket {
  connected: boolean = false;

  private id: string = crypto.randomUUID();
  private callbacks: { [name: string]: Array<(data: any) => void> } = {};

  constructor(auth: object) {
    listeners.set(this.id, (message) => {
      if(message.type === 'connect') {
        this.connected = true;
        this.trigger('connect');
      } else if(message.type === 'disconnect')
        this.close();
      else if(message.type === 'event')
        this.trigger(message.name, message.data);
    });

    send({ type: 'connect', id: this.id, auth });

    // Il worker non si accorge delle schede chiuse
    addEventListener('pagehide', this.disconnect);
  }

  on(name: string, callback: (data: any) => void): void {
    (this.callbacks[name] ??= []).push(callback);
  }

  off(name: string, callback: (data: any) => void): void {
    this.callbacks[name] = (this.callbacks[name] ?? []).filter((item) => item !== callback);
  }

  disconnect = (): void => {
    send({ type: 'disconnect', id: this.id });
    this.close();
  }

  private close(): void {
    this.connected = false;
    listeners.delete(this.id);
    removeEventListener('pagehide', this.disconnect);
  }

  private trigger(name: string, data?: unknown): void {
    for(const callback of [ ...this.callbacks[name] ?? [] ])
      callback(data);
  }
}

export const io = ((_: string, { auth }: { auth: object }) => new WorkerSocket(auth)) as unknown as typeof connect;
