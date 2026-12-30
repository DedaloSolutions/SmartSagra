import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';

import { In, IsNull, MoreThanOrEqual } from 'typeorm';
import { Order, Payment, Session } from '../models';
import { getTransaction } from '../common/Transaction';
import { getCredit, lockOrder, payOrder, refundCash, updatePaid } from '../common/payments';
import { notifyOrderEdit, refreshPayments, refreshRefunds } from '../socket-io';

export default class PaymentController {

    static getList = async (req: Request & { params: { page: string }, query: { q?: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo e valido la pagina
            const page = Number.parseInt(req.params.page);

            if(Number.isNaN(page) || page < 0)
                throw new RestException('Invalid page', undefined, 400);

            const { user } = res.locals.session!;
            const q = (typeof req.query.q === 'string') ? req.query.q.trim() : '';

            // Comprendo anche i cassieri e i clienti eliminati
            const queryBuilder = Payment.createQueryBuilder('payment')
                                        .withDeleted()
                                        .leftJoinAndSelect('payment.cashier', 'cashier')
                                        .leftJoin('payment.order', 'order')
                                        .leftJoin('order.user', 'customer')
                                        .orderBy('payment.id', 'DESC')
                                        .take(50)
                                        .skip(page * 50);

            // Un cassiere vede solo i propri incassi
            if(user.roleName === 'Cashier')
                queryBuilder.andWhere('payment.cashierId = :cashierId', { cashierId: user.id });

            // Cerco per numero dell'ordine, oppure per nome del cassiere o del cliente
            if(/^\d+$/.test(q))
                queryBuilder.andWhere('payment.orderId = :orderId', { orderId: Number.parseInt(q) });
            else if(q.length > 0)
                queryBuilder.andWhere("(CONCAT(cashier.name, ' ', cashier.surname) LIKE :q OR CONCAT(customer.name, ' ', customer.surname) LIKE :q)", { q: `%${q}%` });

            // Restituisco i pagamenti
            res.json(await queryBuilder.getMany());
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static getToday = async (req: Request, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            // Contanti incassati oggi dall'utente, meno quelli rimborsati, da confrontare con quelli in cassa
            const cash = await Payment.sum('amount', {
                cashierId: res.locals.session!.userId,
                method: 'cash',
                cancelledAt: IsNull(),
                createdAt: MoreThanOrEqual(today)
            });

            res.json({ cash: Number(cash ?? 0) });
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static getByOrder = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const id = Number.parseInt(req.params.id);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Un cliente può vedere solo i propri ordini
            const { user } = res.locals.session!;

            if(!await Order.existsBy({ id, ...(user.roleName === 'User' ? { userId: user.id } : {}) }))
                throw new RestException('Order not found', undefined, 404);

            res.json(await Payment.find({ withDeleted: true, relations: { cashier: true }, where: { orderId: id }, order: { id: 'ASC' } }));
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static insert = async (req: Request & { params: { id: string }, body: { amount: number, received?: number, outcome?: 'success' | 'failure' } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const id = Number.parseInt(req.params.id);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            const { user, deviceUuid } = res.locals.session!;
            const isCustomer = (user.roleName === 'User');

            // Un cliente può pagare solo i propri ordini, un cassiere incassa quelli di tutti
            const order = await Order.findOne({ relations: { group: { table: { users: true } } }, where: { id, ...(isCustomer ? { userId: user.id } : {}) } });

            if(order == undefined)
                throw new RestException('Order not found', undefined, 404);

            const { amount, received, outcome } = req.body as { amount: number, received?: number, outcome?: 'success' | 'failure' };

            // Il pagamento online è simulato: l'esito viene scelto da chi prova l'app
            if(isCustomer) {
                if(outcome !== 'success' && outcome !== 'failure')
                    throw new RestException('Invalid value', undefined, 400);

                if(outcome === 'failure')
                    throw new RestException('Payment declined', undefined, 402);
            }

            const transaction = await getTransaction();
            let payment: Payment;

            try {
                await lockOrder(transaction, order);
                payment = await payOrder(transaction, order, isCustomer ? { method: 'online', amount } : { method: 'cash', amount, received, cashier: user });

                // Confermo le modifiche al database
                await transaction.commit();
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }

            notifyOrderEdit(order, order.group?.table?.users, deviceUuid);
            refreshPayments(payment.cashierId);

            // Restituisco l'ordine
            res.json(order);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static getRefunds = async (req: Request & { query: { q?: string } }, res: Response, next: NextFunction) => {
        try {
            const q = (typeof req.query.q === 'string') ? req.query.q.trim().toLowerCase() : '';

            // Cerco gli ordini pagati più del loro totale. La parte offerta è salvata nelle porzioni, quindi il credito esatto si calcola dopo
            const rows = await Order.createQueryBuilder('order')
                                    .leftJoin('order.plates', 'item')
                                    .select('order.id', 'id')
                                    .addSelect('order.paid', 'paid')
                                    .where('order.paid > 0')
                                    .groupBy('order.id')
                                    .having(`order.paid > COALESCE(SUM(item.amount * item.price), 0) OR MAX(item.info LIKE '%"offered"%') = 1`)
                                    .getRawMany<{ id: number }>();

            // Comprendo i tavoli già liberati, perché il cliente passa in cassa a fine cena
            const orders = (rows.length === 0) ? [] : await Order.find({
                withDeleted: true,
                relations: { plates: true, user: true, group: { table: true } },
                where: { id: In(rows.map(({ id }) => id)) },
                order: { id: 'ASC' }
            });

            const refunds = orders
                .map((order) => ({
                    orderId: order.id,
                    amount: getCredit(order),
                    changes: order.changes ?? [],
                    // Gli ordini fatti in cassa sono a nome del cassiere
                    customer: (order.user?.roleName === 'User') ? `${order.user.name} ${order.user.surname}` : undefined,
                    group: order.group?.name,
                    table: order.group?.table?.name
                }))
                .filter(({ amount }) => amount > 0)
                // Un numero è quello dell'ordine, ma può anche far parte del nome del tavolo
                .filter(({ orderId, customer, group, table }) => q.length === 0 || orderId.toString() === q || [ customer, group, table ].some((name) => name?.toLowerCase().includes(q)));

            res.json(refunds);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static refund = async (req: Request & { params: { id: string }, body: { amount: number } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const id = Number.parseInt(req.params.id);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            const { user, deviceUuid } = res.locals.session!;
            const order = await Order.findOne({ relations: { group: { table: { users: true } } }, where: { id } });

            if(order == undefined)
                throw new RestException('Order not found', undefined, 404);

            const transaction = await getTransaction();

            try {
                // Con l'ordine bloccato, due casse non possono consegnare lo stesso rimborso
                await lockOrder(transaction, order);
                await refundCash(transaction, order, req.body.amount, user);

                // Confermo le modifiche al database
                await transaction.commit();
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }

            notifyOrderEdit(order, order.group?.table?.users, deviceUuid);
            refreshPayments(user.id);
            refreshRefunds();

            // Restituisco l'ordine
            res.json(order);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static cancel = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const id = Number.parseInt(req.params.id);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            const { user, deviceUuid } = res.locals.session!;

            // Un cassiere può annullare solo i propri incassi
            const existing = await Payment.findOneBy({ id, ...(user.roleName === 'Cashier' ? { cashierId: user.id } : {}) });

            if(existing == undefined)
                throw new RestException('Payment not found', undefined, 404);

            const order = await Order.findOneOrFail({ relations: { group: { table: { users: true } } }, where: { id: existing.orderId } });
            const transaction = await getTransaction();

            try {
                await lockOrder(transaction, order);

                // Rileggo il pagamento, che potrebbe essere appena stato annullato
                const payment = await transaction.manager.findOneOrFail(Payment, { where: { id }, lock: { mode: 'pessimistic_write' } });

                if(payment.cancelledAt != null)
                    throw new RestException('The payment has already been cancelled', undefined, 409);

                // Un rimborso online è già tornato al cliente
                if(payment.amount < 0 && payment.method === 'online')
                    throw new RestException('This refund cannot be cancelled', undefined, 409);

                payment.cancelledAt = new Date();
                await transaction.manager.save(payment);
                await updatePaid(transaction, order);

                // Restituendo tutto il pagamento, il cliente riceverebbe due volte la parte già rimborsata
                if(order.paid < 0)
                    throw new RestException('Part of this payment has already been refunded', undefined, 409);

                // Confermo le modifiche al database
                await transaction.commit();
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }

            notifyOrderEdit(order, order.group?.table?.users, deviceUuid);
            refreshPayments(existing.cashierId);
            refreshRefunds();

            // Restituisco 204 No Content
            res.status(204).end();
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

}
