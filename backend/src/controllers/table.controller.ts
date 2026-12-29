import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';

import { emit, iterate, refreshKitchen } from '../socket-io';

import { Group, Session, Table, User } from '../models';
import { fitsBookings } from '../common/bookings';

export default class TableController {

    static getList = async (req: Request & { params: { page?: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo la pagina
            const { page: pageStr } = req.params;
            let page: number | undefined = undefined;

            // Se la pagina è presente
            if (pageStr != undefined) {
                // Converto la pagina
                page = Number.parseInt(pageStr);

                // Controllo sia una pagina valida
                if(Number.isNaN(page) || page < 0)
                    throw new RestException('Invalid page number', undefined, 400);
            }

            // Ottengo i tavoli
            const tables = await Table.find({
                ...(page === undefined ? {} : { take: 50, skip: page * 50 }),
                relations: [
                    'users', 'groups', 'groups.orders', 'groups.orders.plates'
                ],
                where: {
                    // Se la richiesta viene da un Cameriere, ottengo solo i tavoli associati al cameriere
                    ...(res.locals.session?.user?.roleName === 'Waiter' ? { users: res.locals.session!.user } : {})
                }
            });

            // Restituisco i tavoli
            res.json(tables);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static get = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            const id = Number.parseInt(idStr);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Ottengo il tavolo
            const table = await Table.findOne({
                relations: [
                    'users', 'groups', 'groups.orders', 'groups.orders.plates'
                ],
                where: {
                    id,
                    // Se la richiesta viene da un Cameriere, ottengo solo i tavoli associati al cameriere
                    ...(res.locals.session?.user?.roleName === 'Waiter' ? { users: res.locals.session!.user } : {})
                }
            });

            // Verifico di aver trovato il tavolo
            if(table == undefined)
                throw new RestException('Table not found', undefined, 404);

            // Restituisco il tavolo
            res.json(table);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static insert = async (req: Request & { body: { name: string, rotated: boolean, seats: Array<number | null>, position: { x: number, y: number }, size: { width: number, height: number }, userIds: number[] } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo i parametri dal body
            const { name, rotated, seats, position, size, userIds } = req.body as { name: string, seats: Array<number | null>, rotated: boolean, position: { x: number, y: number }, size: { width: number, height: number }, userIds: number[] };
    
            // Valido i parametri
            // Nome
            if(name == undefined || name.trim().length === 0)
                throw new RestException('Invalid name', undefined, 400);
    
            // Rotazione
            if(typeof rotated !== 'boolean')
                throw new RestException('Invalid rotated', undefined, 400);
    

            // Posti
            if(seats == undefined || !Array.isArray(seats) || seats.some(groupId => groupId !== null && (Number.isNaN(groupId) || groupId < 1)))
                throw new RestException('Invalid status of seats', undefined, 400);

            // Rimuovo i duplicati e i null e cerco i gruppi
            const groupIds = Array.from(new Set(seats)).filter(groupId => groupId !== null) as number[];
            const groups = (groupIds.length === 0) ? [] : await Group.find({ where: groupIds.map((id) => ({ id })) });
    
            if(groupIds.length !== groups.length)
                throw new RestException('Invalid status of seats', undefined, 400);

            
            // Posizione
            if(position == undefined || typeof position.x !== 'number' || typeof position.y !== 'number')
                throw new RestException('Invalid position', undefined, 400);

            if((Number.isNaN(position.x) || position.x < 0) || (Number.isNaN(position.y) || position.y < 0))
                throw new RestException('Invalid position', undefined, 400);
    
            // Dimensioni
            if(size == undefined || typeof size.width !== 'number' || typeof size.height !== 'number')
                throw new RestException('Invalid size', undefined, 400);

            if((Number.isNaN(size.width) || size.width <= 0) || (Number.isNaN(size.height) || size.height <= 0))
                throw new RestException('Invalid size', undefined, 400);


            // Utenti
            if(userIds == undefined || !Array.isArray(userIds) || userIds.some(userId => Number.isNaN(userId) || userId < 1))
                throw new RestException('Invalid usersIds', undefined, 400);

            // Ottengo gli utenti dal database
            const users = (userIds.length === 0) ? [] : await User.find({
                where: userIds.map(id => ({ id, roleName: 'Waiter' }))
            });

            // Controllo se gli utenti esistono
            if(users.length !== userIds.length)
                throw new RestException('Users not found', undefined, 404);
            
    
            // Creo una nuova istanza di Table
            const table = new Table();
            table.name = name;
            table.rotated = rotated;
            table.seats = seats;

            // Posizione
            table.positionX = position.x;
            table.positionY = position.y;
    
            // Dimensioni
            table.width = size.width;
            table.height = size.height;

            // Camerieri associati
            table.users = users;
    
            // Salvo il tavolo
            await table.save();

            // Sollevo l'evento per l'inserimento di un tavolo
            emit({ ids: { include: [ ...users.map(({ id }) => id) ] }, uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['Receptionist', 'Administrator'] } }, 'table:add', table);
    
            // Restituisco il tavolo
            res.json(table);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static update = async (req: Request & { params: { id: string }, body: { name?: string, rotated?: boolean, seats?: Array<number | null>, position: { x: number, y: number }, size: { width: number, height: number }, usersId?: number[] } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            const id = Number.parseInt(idStr);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Ottengo il tavolo
            const table = await Table.findOne({
                relations: ['users', 'groups', 'groups.orders', 'groups.orders.plates'],
                where: { id }
            });

            // Verifico di aver trovato il tavolo
            if(table == undefined)
                throw new RestException('Table not found', undefined, 404);

            // Aggiorno i campi del tavolo con validazione
            const { name, seats, rotated, position, size, userIds } = req.body as { name?: string, seats?: Array<number | null>, rotated?: boolean, position: { x: number, y: number }, size: { width: number, height: number }, userIds?: number[] };

            // Nome
            if(name !== undefined) {
                if(name.trim().length === 0)
                    throw new RestException('Invalid name', undefined, 400);

                table.name = name;
            }

            // Rotazione
            if(rotated !== undefined) {
                if(typeof rotated !== 'boolean')
                    throw new RestException('Invalid rotated value', undefined, 400);

                table.rotated = rotated;
            }

            // Posti
            if(seats !== undefined) {
                if(!Array.isArray(seats) || seats.some(groupId => groupId !== null && (Number.isNaN(groupId) || groupId < 1)))
                    throw new RestException('Invalid status of seats', undefined, 400);

                // Rimuovo i duplicati e i null e cerco i gruppi
                const groupIds = Array.from(new Set(seats)).filter(groupId => groupId !== null) as number[];
                const groups = (groupIds.length === 0) ? [] : await Group.find({ where: groupIds.map((id) => ({ id })) });
        
                if(groupIds.length !== groups.length)
                    throw new RestException('Invalid status of seats', undefined, 400);

                if(seats.length < table.seats.length && !await fitsBookings(Table.getRepository().manager, table, seats.length))
                    throw new RestException('The table has bookings, move them to another table first', undefined, 409);

                table.seats = seats;
            }

            // Posizione
            if(position != undefined) {
                if(typeof position.x !== 'number' || typeof position.y !== 'number')
                    throw new RestException('Invalid position', undefined, 400);
    
                if((Number.isNaN(position.x) || position.x < 0) || (Number.isNaN(position.y) || position.y < 0))
                    throw new RestException('Invalid position', undefined, 400);
        
                table.positionX = position.x;
                table.positionY = position.y;
            }
           
            // Dimensioni
            if(size != undefined) {
                if(typeof size.width !== 'number' || typeof size.height !== 'number')
                    throw new RestException('Invalid size', undefined, 400);

                if((Number.isNaN(size.width) || size.width <= 0) || (Number.isNaN(size.height) || size.height <= 0))
                    throw new RestException('Invalid size', undefined, 400);

                table.width = size.width;
                table.height = size.height;
            }

            // Utenti
            const previousUserIds = table.users.map(({ id }) => id);

            if(userIds != undefined) {
                if(!Array.isArray(userIds) || userIds.some(userId => Number.isNaN(userId) || userId < 1))
                    throw new RestException('Invalid usersIds', undefined, 400);

                // Ottengo gli utenti dal database
                const users = (userIds.length === 0) ? [] : await User.find({
                    where: userIds.map(id => ({ id, roleName: 'Waiter' }))
                });

                // Controllo se gli utenti esistono
                if(users.length !== userIds.length)
                    throw new RestException('Users not found', undefined, 404);

                // Imposto gli utenti
                table.users = users;
            }

            // Salvo le modifiche
            await table.save();


            // Ottengo gli id dei camerieri che non sono più associati
            const removedUserIds = previousUserIds.filter(id => !table.users.some((user) => id === user.id));

            // Sollevo l'evento per la modifica di un tavolo
            iterate(
                (socket, session) => {
                    // Ignoro tutti gli utenti che non sono dello staff
                    if(session.user.roleName === 'User')
                        return;

                    // Ignoro l'utente che ha effettuato questa richiesta
                    if(session.deviceUuid === res.locals.session!.deviceUuid)
                        return;
                    
                    // Se l'utente è un Administrator
                    if(session.user.roleName === 'Administrator') {
                        // Sollevo l'evento con il tavolo completo
                        socket.emit('table:edit', table);

                        // Continuo il ciclo
                        return;
                    }

                    // Se l'utente è un Receptionist
                    if(session.user.roleName === 'Receptionist') {
                        // Sollevo l'evento con il tavolo ma senza i gruppi
                        socket.emit('table:edit', table);

                        // Continuo il ciclo
                        return;
                    }

                    // Se l'utente è un cameriere
                    if(session.user.roleName === 'Waiter') {
                        // Se è un cameriere che non è più associato al tavolo
                        if(removedUserIds.includes(session.userId)) {
                            // Sollevo un evento delete
                            socket.emit('table:delete', table.id);

                            // Continuo il ciclo
                            return;
                        }

                        // Se è un cameriere che è associato al tavolo
                        if(table.users.some(({ id }) => id === session.userId)) {
                            // Sollevo un evento update
                            socket.emit('table:edit', table);

                            // Continuo il ciclo
                            return;
                        }
                    }
                }
            );
            
            // Il nome del tavolo è mostrato sulle comande
            if(name !== undefined)
                refreshKitchen();

            // Restituisco il tavolo
            res.json(table);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static delete = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            const id = Number.parseInt(idStr);

            // Controllo sia un id valido
            if (Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Ottengo il tavolo
            const table = await Table.findOne({
                relations: ['users'],
                where: { id }
            });

            // Verifico di aver trovato il tavolo
            if(table == undefined)
                throw new RestException('Table not found', undefined, 404);

            if(!await fitsBookings(Table.getRepository().manager, table, 0))
                throw new RestException('The table has bookings, move them to another table first', undefined, 409);

            // Elimino il tavolo
            await table.softRemove();

            // Sollevo l'evento per l'eliminazione di un tavolo
            emit({ ids: { include: [ ...table.users.map(({ id }) => id) ] }, uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['Receptionist', 'Administrator'] } }, 'table:delete', table.id);
            refreshKitchen();

            // Termino la richiesta con 204 No Content
            res.status(204).end();
        } catch (exception) {
            next(exception);
        }
    }
    
}