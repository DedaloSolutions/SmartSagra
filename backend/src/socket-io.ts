import { Server, Socket } from 'socket.io';

import { verifyToken } from './middlewares';
import RestException from './common/RestException';

import { Order, Session, User } from './models';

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

            // Se la sessione non è valida disconnetto il socket, e l'app non riprova
            if(exception instanceof RestException)
                socket.disconnect();
            else
                // Un errore momentaneo chiude solo la connessione, così l'app si riconnette da sola
                socket.conn.close();
        }
    }
);


// Esporto la funzione con cui iterare tra i socket connessi
export const iterate = async (callback: (socket: Socket, session: Session) => void | Promise<void>) => {
    // Itero i websocket
    io.sockets.sockets.forEach(
        (socket) => {
            // Estrapolo la sessione
            const { session } = socket.data as { session?: Session };

            // Se la connessione non è ancora stata identificata, la ignoro
            if(session == undefined)
                return;

            // Richiamo il callback
            callback(socket, session);
        }
    )
}

// Chiude le connessioni di un utente, tranne quella della sessione indicata
export const disconnectUser = (userId: number, exceptSessionId?: number) => iterate(
    (socket, session) => {
        if(session.userId === userId && session.id !== exceptSessionId)
            socket.disconnect();
    }
);

// Esporto la funzione per sollevare eventi 
type Role = 'User' | 'Cashier' | 'Receptionist' | 'Waiter' | 'Cook' | 'Administrator';

interface EmitFilters {
    ids?: { include?: number[], exclude?: number[] },
    uuid?: { include?: string[], exclude?: string[] },
    roles?: { include?: Role[], exclude?: Role[] },
}

export const emit = async (filters: EmitFilters, name: string, data: any) => {
    // Estrapolo i filtri
    const { ids, uuid, roles } = filters;

    iterate(
        (socket, session) => {
            // Controllo se l'utente è incluso in qualche filtro
            const included = (ids?.include != undefined && ids.include.includes(session.userId)) || 
                                (uuid?.include != undefined && uuid.include.includes(session.deviceUuid)) ||
                                (roles?.include != undefined && roles.include.includes(session.user.roleName as Role))

            // Controllo se l'utente è escluso in qualche filtro
            const excluded = (ids?.exclude != undefined && ids.exclude.includes(session.userId)) ||
                                (uuid?.exclude != undefined && uuid.exclude.includes(session.deviceUuid)) ||
                                (roles?.exclude != undefined && roles.exclude.includes(session.user.roleName as Role))

            // Se la sessione non è inclusa nei filtri oppure se è esclusa             
            if(!included || excluded)
                // Esco dalla funzione
                return;

            // Sollevo l'evento
            socket.emit(name, data);
        }
    )
}

// Solleva un evento per tutti gli utenti connessi
export const emitAll = (name: string, data: any) => iterate((socket) => { socket.emit(name, data); });

// Avvisa gli schermi della cucina di ricaricare i piatti
export const refreshKitchen = () => emit({ roles: { include: ['Cook', 'Administrator'] } }, 'kitchen:refresh', null);

// Avvisa di una modifica il cliente, i camerieri del tavolo e la cucina
export const notifyOrderEdit = (order: Order, waiters: User[] = [], deviceUuid: string) => {
    emit({
        ids: { include: [ order.userId, ...waiters.map(({ id }) => id) ] },
        uuid: { exclude: [ deviceUuid ] },
        roles: { include: ['Receptionist', 'Administrator'] }
    }, 'order:edit', order);

    refreshKitchen();
}

// Avvisa il cassiere e gli amministratori di ricaricare l'elenco dei pagamenti
export const refreshPayments = (cashierId: number | null) => emit({
    ids: { include: (cashierId == null) ? [] : [ cashierId ] },
    roles: { include: ['Administrator'] }
}, 'payment:refresh', null);

// Avvisa le casse di ricaricare i rimborsi da consegnare
export const refreshRefunds = () => emit({ roles: { include: ['Cashier', 'Administrator'] } }, 'refund:refresh', null);

// Avvisa il cliente e l'accoglienza di ricaricare le prenotazioni
export const refreshBookings = (userId: number | null) => emit({
    ids: { include: (userId == null) ? [] : [ userId ] },
    roles: { include: ['Receptionist', 'Administrator'] }
}, 'booking:refresh', null);
