import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';

import { emit, refreshKitchen } from '../socket-io';

import { Group, Order, Session, Table } from '../models';
import { getTransaction, Transaction } from '../common/Transaction';

export default class GroupController {

    static getList = async (req: Request & { params: { page?: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo la pagina
            const { page: pageStr } = req.params;
            let page: number | undefined = undefined;

            // Se la pagina è presente
            if(pageStr != undefined) {
                // Converto la pagina
                page = Number.parseInt(pageStr);

                // Controllo sia una pagina valida
                if(Number.isNaN(page) || page < 0)
                    throw new RestException('Invalid page', undefined, 400);
            }

            // Ottengo i gruppi
            const groups = await Group.find({
                ...(page == undefined ? {} : { take: 50, skip: page * 50 }),
                relations: { table: true, orders: true }
            });

            // Restituisco i gruppi
            res.json(groups);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static get = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            let id: number = Number.NaN;

            // Se la pagina è presente
            if(idStr != undefined) {
                // Converto l'id
                id = Number.parseInt(idStr);

                // Controllo sia un id valido
                if(Number.isNaN(id) || id < 1)
                    throw new RestException('Invalid id', undefined, 400);
            }

            // Ottengo il gruppo
            const group = await Group.findOne({
                relations: { table: true, orders: true },
                where: { id }
            });

            // Verifico di averlo trovato
            if(group == undefined)
                throw new RestException('Group not found', undefined, 404);

            // Restituisco il gruppo
            res.json(group);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static insert = async (req: Request & { body: { name: string, color: string, ordersId: number[], tableId: number } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo il body
            const { name, color, ordersId, tableId } = req.body as { name: string, color: string, ordersId: number[], tableId: number };
    
            // Valido il body
            // Name
            if(name == undefined || typeof name !== 'string')
                throw new RestException('Invalid name', undefined, 400);

            // Color
            if(color == undefined || typeof color !== 'string')
                throw new RestException('Invalid color', undefined, 400);
    
            // Orders id
            if(!Array.isArray(ordersId) || ordersId.some(orderId => Number.isNaN(orderId) || orderId < 1))
                throw new RestException('Invalid orders id', undefined, 400);
    
            // Table id
            if(tableId == undefined || Number.isNaN(tableId) || tableId < 1)
                throw new RestException('Invalid table id', undefined, 400);
    
            // Verifico che il tavolo esista
            const table = await Table.findOne({
                relations: { users: true },
                where: { id: tableId }
            });

            if(table == undefined)
                throw new RestException('Table not found', undefined, 404);
    
            // Verifico che tutti gli ordini esistano
            const ordersFromDatabase = (ordersId.length === 0) ? [] : await Order.find({
                relations: { plates: true },
                where: ordersId.map(id => ({ id }))
            });
    
            if (ordersFromDatabase.length !== ordersId.length)
                throw new RestException('Invalid orders', undefined, 400);
    
            // Inizializzo il gruppo
            const group = new Group();
            group.name = name;
            group.color = color;
            group.table = table;
            group.orders = ordersFromDatabase;
    
            // Salvo il gruppo
            await group.save();

            // Sollevo l'evento per un nuovo gruppo
            emit({ ids: { include: [ ...table.users.map(({ id }) => id) ] }, uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: [ 'Receptionist', 'Administrator' ] } }, 'group:add', group);
    
            // Restituisco il gruppo
            res.json(group);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }
    
    static update = async (req: Request & { params: { id: string }, body: { name?: string, color?: string, ordersId?: number[] } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            let id: number = Number.NaN;
    
            // Se la pagina è presente
            if (idStr != undefined) {
                // Converto l'id
                id = Number.parseInt(idStr);
    
                // Controllo sia un id valido
                if (Number.isNaN(id) || id < 1)
                    throw new RestException('Invalid id', undefined, 400);
            }

            // Costruisco il query builder
            const queryBuilder = Group.createQueryBuilder('group')
                               .leftJoinAndSelect('group.orders', 'orders')
                               .leftJoinAndSelect('orders.plates', 'orders_plates')
                               .leftJoinAndSelect('group.table', 'table')
                               .leftJoinAndSelect('table.users', 'users')
                               .where('group.id = :id', { id });

            // Se l'utente è un cameriere, verifico che sia parte degli utenti associati al tavolo
            if(res.locals.session?.user.roleName === 'Waiter')
                queryBuilder.leftJoinAndSelect('table.users', 'waiter')
                            .andWhere('waiter.id = :waiterId', { waiterId: res.locals.session!.userId });

            // Ottengo il gruppo
            const group = await queryBuilder.getOne();
    
            // Verifico di averlo trovato
            if(group == undefined)
                throw new RestException('Group not found', undefined, 404);
    
            // Estrapolo il body
            const { name, color, ordersId } = req.body as { name?: string, color?: string, ordersId?: number[] };
    
            // Inizializzo una variabile per la transazione
            let transaction: Transaction | undefined = undefined;
    
            try {
                // Valido il body
                // Nome
                if(name != undefined) {
                    if(typeof name !== 'string' || name.length === 0)
                        throw new RestException('Invalid name', undefined, 400);

                    group.name = name;
                }
    
                // Colore
                if (color != undefined) {
                    if(typeof color !== 'string' || color.length === 0)
                        throw new RestException('Invalid color', undefined, 400);

                    group.color = color;
                }
    
                // Ordini
                if(ordersId != undefined) {
                    if(!Array.isArray(ordersId) || ordersId.some(orderId => Number.isNaN(orderId) || orderId < 1))
                        throw new RestException('Invalid orders id', undefined, 400);
    
                    // Verifico che gli ordini esistano
                    const ordersFromDatabase = (ordersId.length === 0) ? [] : await Order.find({
                        relations: { plates: true },
                        where: ordersId.map(id => ({ id }))
                    });
    
                    if(ordersFromDatabase.length !== ordersId.length)
                        throw new RestException('Invalid orders', undefined, 400);
    
                    // Inizializzo una transaction
                    transaction = await getTransaction();
    
                    // Aggiorno gli ordini del gruppo
                    group.orders = ordersFromDatabase;
    
                    // Uso la transazione per salvare il gruppo
                    await transaction.manager.save(group);
    
                    // Confermo la transazione
                    await transaction.commit();
                } else
                    // Salvo direttamente se non è necessaria una transazione
                    await group.save();
                
                // Sollevo l'evento per l'aggiornamento del gruppo
                emit({ ids: { include: [ ...group.table.users.map(({ id }) => id) ] }, uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['Receptionist', 'Administrator'] } }, 'group:edit', group);
                refreshKitchen();

                // Restituisco il gruppo
                res.json(group);
            } catch (exception) {
                // Se è presente una transaction, annullo le modifiche
                await transaction?.rollback();
    
                // Rimbalzo l'eccezione
                throw exception;
            }
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static delete = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            let id: number = Number.NaN;

            // Se la pagina è presente
            if(idStr != undefined) {
                // Converto l'id
                id = Number.parseInt(idStr);

                // Controllo sia un id valido
                if(Number.isNaN(id) || id < 1)
                    throw new RestException('Invalid id', undefined, 400);
            }

            // Costruisco il query builder
            const queryBuilder = Group.createQueryBuilder('group')
                               .leftJoinAndSelect('group.table', 'table')
                               .leftJoinAndSelect('table.users', 'users')
                               .where('group.id = :id', { id });

            // Se l'utente è un cameriere, verifico che sia parte degli utenti associati al tavolo
            if(res.locals.session?.user.roleName === 'Waiter')
                queryBuilder.leftJoinAndSelect('table.users', 'waiter')
                            .andWhere('waiter.id = :waiterId', { waiterId: res.locals.session!.userId });

            // Ottengo il gruppo
            const group = await queryBuilder.getOne();

            // Verifico di averlo trovato
            if(group == undefined)
                throw new RestException('Group not found', undefined, 404);

            // Dopo aver liberato il tavolo, nessuno potrebbe più sostituire i piatti finiti in cucina
            const orders = await Order.find({ relations: { plates: true }, where: { groupId: group.id } });

            if(orders.some(({ plates }) => plates.some(({ info }) => info.some(({ status }) => status === 'unavailable'))))
                throw new RestException('Some plates still have to be replaced', undefined, 409);

            // Creo una transaction
            const transaction = await getTransaction();

            try {
                // Elimino il gruppo
                await transaction.manager.softRemove(group);

                // Aggiorno il tavolo
                group.table.seats = group.table.seats.map((groupId) => (groupId === group.id) ? null : groupId);
                await transaction.manager.save(group.table);

                // Confermo le modifiche al database
                await transaction.commit();
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();
                
                // Rimbalzo l'eccezione
                throw exception;
            }
            

            // Sollevo l'evento per l'eliminazione del gruppo
            emit({ ids: { include: [ ...group.table.users.map(({ id }) => id ) ] }, uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: [ 'Receptionist', 'Administrator' ] } }, 'group:delete', group.id);
            refreshKitchen();

            // Restituisco 204 No Content
            res.status(204).end();
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }
    
}