import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';

import { Session, Order, Plate, PlateAmount, Settings, User } from '../models';
import { getTransaction, Transaction } from '../common/Transaction';
import { emit, notifyOrderEdit, refreshPayments, refreshRefunds } from '../socket-io';
import { canChangeStatus, changeStatus, mergeInfo, PLATE_STATUSES, PlateInfo, PlateStatus } from '../common/plateStatus';
import { checkSoldOut, isValidNotes, RequestedPlate, validatePlates } from '../common/orderPlates';
import { getCredit, getTotal, lockOrder, payOrder, refundOnline, toCents } from '../common/payments';
import { PLACE_ID } from '../common/place';
import { getAppUrl } from '../common/appUrl';
import { Mail } from '../channels';
import { formatPrice } from '../common/language';
import { IsNull, Not, Raw } from 'typeorm';

/**
 * Manda al cliente il riepilogo dell'ordine, senza far attendere la risposta
 */
function sendSummary(order: Order, { name, email, language }: User): void {
    const format = (value: number) => formatPrice(value, language);

    Mail.send('order-summary', email, language, {
        name,
        id: order.id.toString(),
        plates: order.plates.map(({ name, amount, price, info }) =>
            [ `${amount} × ${name}: ${format(amount * price)}`, ...info.filter(({ notes }) => notes.trim().length > 0).map(({ notes }) => `– ${notes.trim()}`) ].join('\n')
        ).join('\n'),
        total: format(getTotal(order.plates)),
        url: getAppUrl('home/shopping-cart?orderId=' + order.id)
    });
}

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
                relations: { plates: true },
                order: { id: 'DESC' },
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
                relations: { plates: true },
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

    static insert = async (req: Request & { body: { plates: RequestedPlate[], payment?: { amount: number, received: number } } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo il body
            const { plates }: { plates: RequestedPlate[] } = req.body;

            // Valido il body
            validatePlates(plates);

            // Controllo che ogni id corrisponda ad un piatto esistente
            const platesFromDatabase = (plates.length === 0) ? [] : await Plate.find({
                where: plates.map(({ id }) => ({ id }))
            })

            if(platesFromDatabase.length !== plates.length)
                throw new RestException('Invalid plates', undefined, 400);

            checkSoldOut(platesFromDatabase);

            // Inizializzo l'ordine
            const order = new Order();
            order.user = res.locals.session!.user;
            order.plates = plates.map(
                ({ id: plateId, amount, info }) => {
                    const plate = new PlateAmount();
                    plate.plateId = plateId;
                    plate.amount = amount;
                    plate.info = mergeInfo(info);

                    // Conservo nome e prezzo attuali
                    const { name, price } = platesFromDatabase.find(({ id }) => id === plateId)!;
                    plate.name = name;
                    plate.price = price;

                    return plate;
                }
            );


            // Alla cassa l'ordine viene incassato nella stessa richiesta
            const { user } = res.locals.session!;
            const { payment } = req.body as { payment?: { amount: number, received: number } };

            if(payment != undefined && user.roleName === 'User')
                throw new RestException('Invalid value', undefined, 400);

            order.paid = 0;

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

                // Se il pagamento non è valido, non viene creato nemmeno l'ordine
                if(payment != undefined)
                    await payOrder(transaction, order, { method: 'cash', amount: payment.amount, received: payment.received, cashier: user });

                // Confermo le modifiche al database
                await transaction.commit();

                // Sollevo l'evento per l'inserimento di un nuovo ordine
                emit({ ids: { include: [ res.locals.session!.userId ] }, uuid: { exclude: [ res.locals.session!.deviceUuid ] } }, 'order:add', order);
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }

            // Se l'ordine è stato fatto da un cliente, gli mando il riepilogo
            if(user.roleName === 'User')
                sendSummary(order, user);

            if(payment != undefined)
                refreshPayments(user.id);

            // Restituisco l'ordine
            res.json(order);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static addPlates = async (req: Request & { params: { id: string }, body: { plates: RequestedPlate[] } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const id = Number.parseInt(req.params.id);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Estrapolo e valido il body
            const { plates }: { plates: RequestedPlate[] } = req.body;
            validatePlates(plates);

            if(plates.length === 0)
                throw new RestException('Invalid plates', undefined, 400);

            // Un cliente può aggiungere piatti solo ai propri ordini
            const { user, deviceUuid } = res.locals.session!;
            const order = await Order.findOne({ relations: { group: { table: { users: true } } }, where: { id, userId: user.id } });

            if(order == undefined)
                throw new RestException('Order not found', undefined, 404);

            // Se il gruppo è stato eliminato, i clienti hanno già lasciato il tavolo
            if(order.groupId != undefined && order.group == undefined)
                throw new RestException('The order is closed, place a new one', undefined, 409);

            // Controllo che i piatti esistano e siano disponibili
            const platesFromDatabase = await Plate.find({ where: plates.map(({ id }) => ({ id })) });

            if(platesFromDatabase.length !== plates.length)
                throw new RestException('Invalid plates', undefined, 400);

            checkSoldOut(platesFromDatabase);

            const transaction = await getTransaction();

            try {
                // Blocco l'ordine, perché due aggiunte contemporanee potrebbero inserire lo stesso piatto
                await lockOrder(transaction, order);

                for(const { id: plateId, amount, info } of plates) {
                    const { name, price } = platesFromDatabase.find(({ id }) => id === plateId)!;
                    let plate = order.plates.find((plate) => plate.plateId === plateId);

                    if(plate == undefined)
                        order.plates.push(plate = PlateAmount.create({ orderId: id, plateId, name, price, amount: 0, info: [] }));

                    // Ogni piatto di un ordine ha un solo prezzo
                    if(plate.price !== price)
                        throw new RestException('The price of a plate has changed, place a new order', undefined, 409);

                    // Aggiungo le nuove porzioni in fondo, senza toccare quelle già in preparazione
                    plate.amount += amount;
                    plate.info = [ ...plate.info, ...mergeInfo(info) ];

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

            notifyOrderEdit(order, order.group?.table?.users, deviceUuid);
            sendSummary(order, user);

            // I piatti aggiunti riducono l'eventuale rimborso da ritirare
            refreshRefunds();

            // Restituisco l'ordine
            res.json(order);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static updateNotes = async (req: Request & { params: { id: string }, body: { plateId: number, index: number, notes: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const id = Number.parseInt(req.params.id);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Estrapolo e valido il body
            const { plateId, index, notes } = req.body as { plateId: number, index: number, notes: string };

            if(!isValidNotes(notes))
                throw new RestException('Invalid notes', undefined, 400);

            // Un cameriere può modificare solo gli ordini dei propri tavoli
            const { user, deviceUuid } = res.locals.session!;
            const order = await Order.findOne({ relations: { group: { table: { users: true } } }, where: { id } });

            if(order == undefined || (user.roleName === 'Waiter' && !order.group?.table?.users.some(({ id }) => id === user.id)))
                throw new RestException('Order not found', undefined, 404);

            const transaction = await getTransaction();

            try {
                order.plates = await transaction.manager.find(PlateAmount, { where: { orderId: id }, lock: { mode: 'pessimistic_write' } });
                const plate = order.plates.find((plate) => plate.plateId === plateId);

                if(plate?.info[index] == undefined)
                    throw new RestException('Invalid plates', undefined, 400);

                // Aggiorno solo la nota richiesta
                plate.info = plate.info.map((info, i) => (i === index) ? { ...info, notes } : info);
                await transaction.manager.save(plate);

                // Confermo le modifiche al database
                await transaction.commit();
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }

            notifyOrderEdit(order, order.group?.table?.users, deviceUuid);

            // Restituisco l'ordine
            res.json(order);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static update = async (req: Request & { params: { id: string }, body: { plates?: Array<{ id: number, amount: number, info: PlateInfo[] }> } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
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
            const queryBuilder = Order.createQueryBuilder('order')
                               .leftJoinAndSelect('order.plates', 'plates')
                               .leftJoinAndSelect('order.group', 'group')
                               .leftJoinAndSelect('group.table', 'table')
                               .leftJoinAndSelect('table.users', 'users')
                               .where('order.id = :id', { id });

            // Se l'utente è un cameriere, verifico che sia parte degli utenti associati al tavolo
            if(res.locals.session?.user.roleName === 'Waiter')
                queryBuilder.leftJoinAndSelect('table.users', 'waiter')
                            .andWhere('waiter.id = :waiterId', { waiterId: res.locals.session!.userId });

            // Ottengo l'ordine
            const order = await queryBuilder.getOne();

            // Mi assicuro di averlo trovato
            if(order == undefined)
                throw new RestException('Order not found', undefined, 404);

            // Estrapolo il body
            const { plates }: { plates: RequestedPlate[] } = req.body;

            // Inizializzo una variabile per la transazione
            let transaction: Transaction | undefined = undefined;

            try {
                // Valido il body
                // Plates
                if(plates != undefined) {
                    // Controllo abbiano le proprietà corrette
                    validatePlates(plates);

                    // Controllo che ogni id corrisponda ad un piatto esistente
                    const platesFromDatabase = (plates.length === 0) ? [] : await Plate.find({
                        withDeleted: true,
                        where: plates.map(({ id }) => ({ id }))
                    });

                    // I piatti eliminati sono validi solo se facevano già parte dell'ordine
                    const removed = platesFromDatabase.some(({ id, deletedAt }) => deletedAt != null && !order.plates.some(({ plateId }) => plateId === id));

                    if(platesFromDatabase.length !== plates.length || removed)
                        throw new RestException('Invalid plates', undefined, 400);

                    // Visto che devo aggiornare più entità, inizializzo una transaction
                    transaction = await getTransaction();

                    // Rileggo i piatti bloccandoli, perché la cucina potrebbe averne appena cambiato lo stato
                    order.plates = await transaction.manager.find(PlateAmount, { where: { orderId: order.id }, lock: { mode: 'pessimistic_write' } });

                    // I piatti esauriti possono restare nell'ordine, ma non aumentare
                    checkSoldOut(platesFromDatabase.filter(({ id }) =>
                        plates.find((plate) => plate.id === id)!.amount > (order.plates.find(({ plateId }) => plateId === id)?.amount ?? 0)
                    ));

                    // Aggiorno o inserisco i piatti
                    for(const plate of plates) {
                        // Ottengo l'entità pre esistente
                        const existingPlate = order.plates.find(({ plateId }) => plateId === plate.id);

                        if(existingPlate != undefined) {
                            // Se esiste già, aggiorno l'ammontare
                            existingPlate.amount = plate.amount;
                            existingPlate.info = mergeInfo(plate.info, existingPlate.info);
                            await transaction.manager.save(existingPlate);
                        } else {
                            // Altrimenti creo una nuova entità
                            const { name, price } = platesFromDatabase.find(({ id }) => id === plate.id)!;

                            const newPlate = PlateAmount.create({
                                name,
                                price,
                                amount: plate.amount,
                                info: mergeInfo(plate.info),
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

                // Sollevo l'evento per l'ordine aggiornato
                notifyOrderEdit(order, order.group?.table?.users, res.locals.session!.deviceUuid);
            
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

    static getKitchen = async (req: Request, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Ottengo i piatti in preparazione o pronti, compresi quelli eliminati dal menu dopo l'ordine
            const orders = await Order.find({
                withDeleted: true,
                relations: { plates: { plate: { category: true } }, group: { table: true } },
                where: {
                    deletedAt: IsNull(),
                    groupId: Not(IsNull()),
                    plates: { info: Raw((alias) => `(${alias} LIKE '%"sent"%' OR ${alias} LIKE '%"ready"%')`) }
                }
            });

            // Costruisco le comande, ignorando i gruppi e i tavoli eliminati
            const tickets = orders
                .filter(({ group }) => group != undefined && group.deletedAt == null && group.table != undefined && group.table.deletedAt == null)
                .map(({ id, group, plates }) => ({
                    orderId: id,
                    table: group.table.name,
                    group: { name: group.name, color: group.color },
                    plates: plates.flatMap(({ plateId, name, plate, info }) => info
                        .map(({ status, notes, sentAt }, index) => ({ plateId, index, name, category: plate.category.name, status, notes, sentAt }))
                        .filter(({ status }) => ['sent', 'ready'].includes(status))
                    )
                }))
                .filter(({ plates }) => plates.length > 0);

            // Restituisco le comande
            res.json(tickets);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static updateStatus = async (req: Request & { params: { id: string }, body: { status: PlateStatus, items: Array<{ plateId: number, index: number }> } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const id = Number.parseInt(req.params.id);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Estrapolo e valido il body
            const { status, items } = req.body as { status: PlateStatus, items: Array<{ plateId: number, index: number }> };

            if(!PLATE_STATUSES.includes(status))
                throw new RestException('Invalid status', undefined, 400);

            if(!Array.isArray(items) || items.length === 0 || items.some((item) => !Number.isInteger(item?.plateId) || !Number.isInteger(item?.index)))
                throw new RestException('Invalid plates', undefined, 400);

            // Ottengo l'ordine
            const { roleName, id: userId } = res.locals.session!.user;
            const order = await Order.findOne({ relations: { group: { table: { users: true } } }, where: { id } });
            const waiters = order?.group?.table?.users || [];

            // Un cameriere può modificare solo gli ordini dei propri tavoli
            if(order == undefined || (roleName === 'Waiter' && !waiters.some((user) => user.id === userId)))
                throw new RestException('Order not found', undefined, 404);

            const { paymentRequired } = await Settings.load();

            // Cambio lo stato di tutti i piatti richiesti, oppure di nessuno
            const transaction = await getTransaction();
            const names: string[] = [];

            try {
                // Blocco anche l'ordine, perché il pagamento potrebbe essere annullato nello stesso momento
                await lockOrder(transaction, order);

                const unpaid = getTotal(order.plates) > order.paid;

                for(const { plateId, index } of items) {
                    const plate = order.plates.find((plate) => plate.plateId === plateId);
                    const info = plate?.info[index];

                    if(plate == undefined || info == undefined)
                        throw new RestException('Invalid plates', undefined, 400);

                    if(!canChangeStatus(roleName, info.status, status))
                        throw new RestException('The plate status cannot be changed', undefined, 409);

                    // Un piatto che la cucina riporta in preparazione era già stato inviato
                    if(paymentRequired && unpaid && info.status === 'new' && status === 'sent')
                        throw new RestException('The order must be paid before sending it to the kitchen', undefined, 409);

                    plate.info = plate.info.map((info, i) => (i === index) ? changeStatus(info, status) : info);
                    names.push(plate.name);
                }

                for(const plate of order.plates)
                    await transaction.manager.save(plate);

                // Confermo le modifiche al database
                await transaction.commit();
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }

            // Sollevo l'evento per l'ordine aggiornato
            notifyOrderEdit(order, waiters, res.locals.session!.deviceUuid);

            // Avviso i camerieri del tavolo che possono ritirare i piatti, oppure che devono sostituirli
            if(status === 'ready' || status === 'unavailable')
                emit({ ids: { include: waiters.map(({ id }) => id) } }, 'plate:' + status, { tableId: order.group?.table?.id, table: order.group?.table?.name, group: order.group?.name, plates: names });

            // Restituisco l'ordine
            res.json(order);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static replacePlate = async (req: Request & { params: { id: string }, body: { plateId: number, index: number, replacementId: number | null, notes?: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const id = Number.parseInt(req.params.id);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Estrapolo e valido il body: senza un sostituto, la porzione viene tolta
            const { plateId, index, replacementId, notes = '' } = req.body as { plateId: number, index: number, replacementId: number | null, notes?: string };

            if(!Number.isInteger(plateId) || !Number.isInteger(index) || (replacementId !== null && (!Number.isInteger(replacementId) || replacementId === PLACE_ID)))
                throw new RestException('Invalid plates', undefined, 400);

            if(!isValidNotes(notes))
                throw new RestException('Invalid notes', undefined, 400);

            // Un cameriere può modificare solo gli ordini dei propri tavoli
            const { user, deviceUuid } = res.locals.session!;
            const order = await Order.findOne({ relations: { group: { table: { users: true } } }, where: { id } });

            if(order == undefined || (user.roleName === 'Waiter' && !order.group?.table?.users.some(({ id }) => id === user.id)))
                throw new RestException('Order not found', undefined, 404);

            const replacement = (replacementId === null) ? null : await Plate.findOneBy({ id: replacementId });

            if(replacementId !== null && replacement == undefined)
                throw new RestException('Plate not found', undefined, 404);

            if(replacement != undefined)
                checkSoldOut([ replacement ]);

            const transaction = await getTransaction();
            let refunded: number = 0;

            try {
                await lockOrder(transaction, order);

                const plate = order.plates.find((plate) => plate.plateId === plateId);
                const info = plate?.info[index];

                if(plate == undefined || info == undefined)
                    throw new RestException('Invalid plates', undefined, 400);

                // Una porzione non ancora inviata si può sostituire solo se il piatto è esaurito
                const isSoldOut = (info.status === 'new' && plateId !== PLACE_ID && await transaction.manager.existsBy(Plate, { id: plateId, soldOut: true }));

                if(info.status !== 'unavailable' && !isSoldOut)
                    throw new RestException('The plate cannot be replaced', undefined, 409);

                // Il cliente ha già pagato: se il sostituto costa di più, la differenza la offre la sagra
                const isPaid = getTotal(order.plates) <= order.paid;
                const price = toCents(plate.price) - toCents(info.offered ?? 0);

                // Tolgo la porzione
                plate.info = plate.info.filter((_, i) => i !== index);
                plate.amount--;

                if(replacement != undefined) {
                    let target = order.plates.find((plate) => plate.plateId === replacement.id);

                    // Ogni piatto di un ordine ha un solo prezzo: se c'era già, resta quello
                    if(target == undefined)
                        order.plates.push(target = PlateAmount.create({ orderId: id, plateId: replacement.id, name: replacement.name, price: replacement.price, amount: 0, info: [] }));

                    const offered = isPaid ? Math.max(0, toCents(target.price) - price) / 100 : 0;

                    // Il sostituto va subito in cucina, se la porzione finita c'era già arrivata
                    target.info = [ ...target.info, {
                        ...((info.status === 'new') ? { status: 'new' as const, notes } : changeStatus({ status: 'new', notes }, 'sent')),
                        ...((offered > 0) ? { offered } : {})
                    } ];
                    target.amount++;

                    await transaction.manager.save(target);
                }

                if(plate.amount > 0)
                    await transaction.manager.save(plate);
                else {
                    order.plates = order.plates.filter((current) => current !== plate);
                    await transaction.manager.delete(PlateAmount, { orderId: id, plateId });
                }

                // La colonna è esclusa dai salvataggi dell'ordine, che potrebbero contenere un valore non aggiornato
                order.changes = [ ...(order.changes ?? []), { name: plate.name, replacement: replacement?.name ?? null } ];
                await transaction.manager.query('UPDATE `order` SET `changes` = ? WHERE `id` = ?', [ JSON.stringify(order.changes), id ]);

                refunded = await refundOnline(transaction, order);

                // Confermo le modifiche al database
                await transaction.commit();
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }

            notifyOrderEdit(order, order.group?.table?.users, deviceUuid);
            refreshRefunds();

            if(refunded > 0)
                refreshPayments(null);

            // Restituisco l'ordine, con quanto è stato rimborsato online e quanto va ritirato in cassa
            res.json({ order, refunded, credit: getCredit(order) });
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