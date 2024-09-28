import { Server, Socket } from 'socket.io';

import { verifyToken } from './middlewares';
import RestException from './common/RestException';

import { Session } from './models';

import Log from './common/Log';

// Creo il socket IO
const io = new Server();
export default io;

// Aggiungo gli handler degli eventi
io.on('connection',
    async (socket: Socket) => {
        try {
            // Log
            Log.log(`Nuova connessione websocket: ${socket.id}`, 'WS');
            
            // Verifico l'autenticazione
            const session = await new Promise<Session>(
                async (resolve, reject) => {
                    // Estrapolo il middleware per verificare il refreshToken
                    const middleware = verifyToken('refreshToken') as (req: { headers: { uuid?: string | string[], authorization?: string | string[] }}, res: { locals: { session?: Session }, status?: (state: number) => void, json: (response: any) => void }, next: (...args: any[]) => any) => void;
                    
                    // Dichiaro l'oggetto di variabili locali che viene popolato con la sessione dell'utente
                    const locals: { session?: Session } = {};

                    // Richiamo il middleware simulando una richiesta HTTP
                    await middleware(
                        {
                            headers: {
                                authorization: socket.handshake.auth.refreshToken, 
                                uuid: socket.handshake.auth.uuid
                            }
                        }, {
                            locals,
                            json: (exception: RestException) => {
                                reject(exception);
                            } 
                        },
                        () => {
                            resolve(locals.session!);
                        }
                    );
                }
            )
           
            // Log
            Log.log(`Connessione websocket ${socket.id} identificata con l'utente ${session.userId} (${session.user.name} ${session.user.surname})`, 'WS');

            // Inserisco la sessione nel socket
            socket.data.session = session;
        } catch (exception) {
            // Warn
            Log.warn(`Errore nell'identificare la connessione websocket ${socket.id}`, 'WS');

            // Disconnetto il socket
            socket.disconnect();
        }
    }
);


// Esporto la funzione con cui iterare tra i socket connessi
export const iterate = async (callback: (socket: Socket, session: Session) => void | Promise<void>) => {
    // Itero i websocket
    io.sockets.sockets.forEach(
        (socket) => {
            // Estrapolo la sessione
            const { session } = socket.data as { session: Session };

            // Richiamo il callback
            callback(socket, session);
        }
    )
}

// Esporto la funzione per sollevare eventi
export const emit = async (userId: number[], name: string, data: any) => {
    iterate(
        (socket, session) => {
            // Se non coincide con l'utente a cui devo mandare la richiesta, lo ignoro
            if(!userId.includes(session.user.id))
                return;

            // Se l'utente coincide, sollevo un'evento
            socket.emit(name, data);
        }
    )
}