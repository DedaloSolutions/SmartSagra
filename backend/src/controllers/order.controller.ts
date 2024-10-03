import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';

import { Session, Order, Plate, Group, PlateAmount } from '../models';
import { getTransaction, Transaction } from '../common/Transaction';

export default class OrderController {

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

            // Ottengo gli ordini
            const orders = await Order.find({
                ...(page == undefined ? {} : { take: 50, skip: page * 50 }),
                relations: ['plates', 'group'],
                where: {
                    // Ottengo solo gli ordini che riguardano l'utente che effettua la richiesta
                    ...(res.locals.session?.user?.roleName === 'User' ? { userId: res.locals.session?.userId } : {})
                }
            });

            // Restituisco gli ordini
            res.json(orders);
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

            // Ottengo l'ordine
            const order = await Order.findOne({
                relations: ['plates', 'group'],
                where: {
                    id,
                    // Ottengo solo gli ordini che riguardano l'utente che effettua la richiesta
                    ...(res.locals.session?.user?.roleName === 'User' ? { userId: res.locals.session?.userId } : {})
                }
            });

            // Mi assicuro di averlo trovato
            if(order == undefined)
                throw new RestException('Order not found', undefined, 404);

            // Restituisco l'ordine
            res.json(order);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static insert = async (req: Request & { body: { plates: Array<{ id: number, amount: number, info: Array<{ status: 'new' | 'sent' | 'delivered', notes: string }> }>, groupId?: number } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo il body
            const { plates, groupId } = req.body as { plates: Array<{ id: number, amount: number, info: Array<{ status: 'new' | 'sent' | 'delivered', notes: string }> }>, groupId?: number };

            // Valido il body
            // Plates
            if(plates == undefined || !Array.isArray(plates))
                throw new RestException('Invalid plates', undefined, 400);

            // Controllo abbia le proprietà corrette
            const invalid = plates.some(
                (plate) => {
                    return (!('id' in plate) || (Number.isNaN(plate.id) || plate.id < 1)) ||
                        (!('amount' in plate) || (Number.isNaN(plate.amount) || plate.amount < 1)) ||
                        (!('info' in plate) || !Array.isArray(plate.info) || plate.info.length !== plate.amount || plate.info.some(
                            (info) => {
                                return (!('status' in info) || typeof info.status !== 'string' || !['new', 'sent', 'delivered'].includes(info.status)) ||
                                       (!('notes' in info) || typeof info.notes !== 'string');
                            }
                        ));
                }
            );

            if(invalid)
                throw new RestException('Invalid plates', undefined, 400);

            // Controllo che ogni id corrisponda ad un piatto esistente
            const platesFromDatabase = (plates.length === 0) ? [] : await Plate.find({
                where: plates.map(({ id }) => ({ id }))
            })

            if(platesFromDatabase.length !== plates.length)
                throw new RestException('Invalid plates', undefined, 400);

            // Inizializzo l'ordine
            const order = new Order();
            order.user = res.locals.session!.user;
            order.plates = plates.map(
                ({ id: plateId, amount, info }) => {
                    const plate = new PlateAmount();
                    plate.plateId = plateId;
                    plate.amount = amount;
                    plate.info = info;
                    return plate;
                }
            );

            // Group id
            if(groupId != undefined) {
                if(Number.isNaN(groupId) || groupId < 1)
                    throw new RestException('Invalid group id', undefined, 400);
    
                // Ottengo il gruppo
                const group = await Group.findOneBy({ id: groupId });

                if(group == undefined)
                    throw new RestException('Invalid group id', undefined, 400);

                // Imposto il gruppo
                order.group = group;
            }


            // Creo una transaction
            const transaction = await getTransaction();

            try {
                // Salvo l'ordine
                await transaction.manager.save(order);

                // Salvo i piatti legati all'ordine
                for(const plate of order.plates) {
                    plate.orderId = order.id;
                    await transaction.manager.save(plate);
                }

                // Confermo le modifiche al database
                await transaction.commit();
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }

            // Restituisco l'ordine
            res.json(order);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static update = async (req: Request & { params: { id: string }, body: { plates?: Array<{ id: number, amount: number, info: Array<{ status: 'new' | 'sent' | 'delivered', notes: string }> }>, groupId?: number } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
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

            // Ottengo l'ordine
            const order = await Order.findOne({
                relations: ['plates', 'group', 'group.table', 'group.table.users'],
                where: {
                    id,
                    // Se la richiesta viene da un Cameriere, ottengo solo gli ordini associati al cameriere
                    ...(res.locals.session?.user?.roleName === 'Waiter' ? { group: { table: { users: res.locals.session!.user } } } : {})
                }
            });

            // Mi assicuro di averlo trovato
            if(order == undefined)
                throw new RestException('Order not found', undefined, 404);

            // Estrapolo il body
            const { plates, groupId } = req.body as { plates: Array<{ id: number, amount: number, info: Array<{ status: 'new' | 'sent' | 'delivered', notes: string }> }>, groupId: number };

            // Inizializzo una variabile per la transazione
            let transaction: Transaction | undefined = undefined;

            try {
                // Valido il body
                // Group id
                if(groupId != undefined) {
                    if(Number.isNaN(groupId) || groupId < 1)
                        throw new RestException('Invalid group id', undefined, 400);

                    const group = await Group.findOneBy({ id: groupId });

                    if(group == undefined)
                        throw new RestException('Invalid group id', undefined, 400);

                    // Applico le modifiche a order
                    order.group = group;
                }

                // Plates
                if(plates != undefined) {
                    // Controllo sia un'array
                    if(!Array.isArray(plates))
                        throw new RestException('Invalid plates', undefined, 400);

                    // Controllo abbia le proprietà corrette
                    const invalid = plates.some(
                        (plate) => {
                            return (!('id' in plate) || (Number.isNaN(plate.id) || plate.id < 1)) ||
                                (!('amount' in plate) || (Number.isNaN(plate.amount) || plate.amount < 1)) ||
                                (!('info' in plate) || !Array.isArray(plate.info) || plate.info.length !== plate.amount || plate.info.some(
                                    (info) => {
                                        return (!('status' in info) || typeof info.status !== 'string' || !['new', 'sent', 'delivered'].includes(info.status)) ||
                                            (!('notes' in info) || typeof info.notes !== 'string');
                                    }
                                ));
                        }
                    );

                    if(invalid)
                        throw new RestException('Invalid plates', undefined, 400);

                    // Controllo che ogni id corrisponda ad un piatto esistente
                    const platesFromDatabase = (plates.length === 0) ? [] : await Plate.find({
                        where: plates.map(({ id }) => ({ id }))
                    })

                    if(platesFromDatabase.length !== plates.length)
                        throw new RestException('Invalid plates', undefined, 400);

                    // Visto che devo aggiornare più entità, inizializzo una transaction
                    transaction = await getTransaction();

                    // Aggiorno o inserisco i piatti
                    for(const plate of plates) {
                        // Ottengo l'entità pre esistente
                        const existingPlate = order.plates.find(({ plateId }) => plateId === plate.id);

                        if(existingPlate != undefined) {
                            // Se esiste già, aggiorno l'ammontare
                            existingPlate.amount = plate.amount;
                            existingPlate.info = plate.info;
                            await transaction.manager.save(existingPlate);
                        } else {
                            // Altrimenti creo una nuova entità
                            const newPlate = PlateAmount.create({
                                amount: plate.amount,
                                info: plate.info,
                                plateId: plate.id,
                                orderId: order.id
                            });

                            // Salvo l'entità
                            await transaction.manager.save(newPlate);

                            // Inserisco l'entità nell'ordine
                            order.plates.push(newPlate);
                        }
                    }

                    // Rimuovo i piatti che non sono presenti nella richiesta
                    const platesToRemove = order.plates.filter((ep) => !plates.some((p) => p.id === ep.plateId));

                    for(const plateToRemove of platesToRemove)
                        await transaction.manager.remove(plateToRemove);

                    order.plates = order.plates.filter(({ plateId }) => !platesToRemove.some((p) => p.plateId === plateId));
                }

                // Se non è presente una transaction
                if(transaction == undefined)
                    // Salvo le modifiche direttamente
                    await order.save();
                else {
                    // Altrimenti uso la transazione
                    await transaction.manager.save(order);

                    // Confermo le modifiche
                    await transaction.commit();
                }
            
                // Restituisco l'ordine
                res.json(order);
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

            // Ottengo l'ordine
            const order = await Order.findOne({
                where: { id }
            });

            // Mi assicuro di averlo trovato
            if(order == undefined)
                throw new RestException('Order not found', undefined, 404);

            // Elimino l'ordine
            order.softRemove();

            // Restituisco 204 No Content
            res.status(204).end();
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

}