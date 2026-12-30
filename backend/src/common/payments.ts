import { Order, Payment, PlateAmount, User } from '../models';
import { PaymentMethod } from '../models/payment.model';
import { PlateInfo } from './plateStatus';
import { Transaction } from './Transaction';
import RestException from './RestException';

// I calcoli sono in centesimi, perché i numeri decimali perdono precisione
export const toCents = (value: number): number => Math.round(value * 100);

const MAX_CENTS: number = 99999999;

/**
 * Calcola il totale di un ordine, senza la parte offerta dalla sagra
 */
export function getTotal(plates: Array<Pick<PlateAmount, 'amount' | 'price' | 'info'>>): number {
    return plates.reduce((acc, { amount, price, info }) => acc + amount * toCents(price) - toCents(getOffered(info)), 0) / 100;
}

/**
 * Calcola quanto è offerto dalla sagra in un gruppo di porzioni
 */
export function getOffered(info: PlateInfo[] = []): number {
    return info.reduce((acc, { offered }) => acc + toCents(offered ?? 0), 0) / 100;
}

/**
 * Calcola quanto va restituito di un ordine pagato più del suo totale. Se si aggiungono altri piatti, si riduce da solo
 */
export function getCredit({ plates, paid }: Pick<Order, 'plates' | 'paid'>): number {
    return Math.max(0, toCents(paid) - toCents(getTotal(plates))) / 100;
}

/**
 * Blocca un ordine e ne aggiorna i dati, così due pagamenti contemporanei non possono sommarsi
 */
export async function lockOrder({ manager }: Transaction, order: Order): Promise<void> {
    const { paid, changes } = await manager.findOneOrFail(Order, { where: { id: order.id }, lock: { mode: 'pessimistic_write' } });

    order.paid = paid;
    order.changes = changes;
    order.plates = await manager.find(PlateAmount, { where: { orderId: order.id }, lock: { mode: 'pessimistic_write' } });
}

/**
 * Aggiorna quanto è stato pagato per un ordine, in base ai pagamenti e ai rimborsi non annullati
 */
export async function updatePaid({ manager }: Transaction, order: Order): Promise<void> {
    const payments = await manager.find(Payment, { where: { orderId: order.id } });

    order.paid = payments.filter(({ cancelledAt }) => cancelledAt == null).reduce((acc, { amount }) => acc + toCents(amount), 0) / 100;

    // La colonna è esclusa dai salvataggi dell'ordine, che potrebbero contenere un valore non aggiornato
    await manager.query('UPDATE `order` SET `paid` = ? WHERE `id` = ?', [ order.paid, order.id ]);
}

/**
 * Salda ciò che resta da pagare di un ordine già bloccato
 * @param amount L'importo mostrato a chi paga: se nel frattempo è cambiato, il pagamento viene rifiutato
 */
export async function payOrder(transaction: Transaction, order: Order, { method, amount, received, cashier }: { method: PaymentMethod, amount: number, received?: number, cashier?: User }): Promise<Payment> {
    const due = toCents(getTotal(order.plates)) - toCents(order.paid);

    if(due <= 0)
        throw new RestException('The order is already paid', undefined, 409);

    if(typeof amount !== 'number' || toCents(amount) !== due)
        throw new RestException('The amount to pay has changed, check it again', undefined, 409);

    if(method === 'cash') {
        if(typeof received !== 'number' || !(toCents(received) >= due))
            throw new RestException('The received amount is not enough', 'received', 400);

        if(toCents(received) > MAX_CENTS)
            throw new RestException('Invalid value', 'received', 400);
    }

    const payment = new Payment();
    payment.method = method;
    payment.amount = due / 100;
    payment.received = (method === 'cash') ? toCents(received!) / 100 : null;
    payment.cancelledAt = null;
    payment.orderId = order.id;
    payment.cashierId = cashier?.id ?? null;
    await transaction.manager.save(payment);

    payment.cashier = cashier ?? null;

    await updatePaid(transaction, order);

    return payment;
}

/**
 * Registra un rimborso, che è un pagamento con l'importo negativo
 */
async function addRefund(transaction: Transaction, order: Order, method: PaymentMethod, amount: number, cashier?: User): Promise<void> {
    await transaction.manager.save(Payment.create({ method, amount: -amount, received: null, cancelledAt: null, orderId: order.id, cashierId: cashier?.id ?? null }));
    await updatePaid(transaction, order);
}

/**
 * Restituisce subito il credito di un ordine già bloccato, fino a quanto è stato pagato online: il resto si ritira in cassa.
 * Anche il rimborso è simulato
 * @returns L'importo restituito
 */
export async function refundOnline(transaction: Transaction, order: Order): Promise<number> {
    const payments = await transaction.manager.find(Payment, { where: { orderId: order.id, method: 'online' } });
    const paid = payments.filter(({ cancelledAt }) => cancelledAt == null).reduce((acc, { amount }) => acc + toCents(amount), 0) / 100;
    const amount = Math.min(getCredit(order), paid);

    if(amount <= 0)
        return 0;

    await addRefund(transaction, order, 'online', amount);

    return amount;
}

/**
 * Restituisce in contanti il credito di un ordine già bloccato
 * @param amount L'importo mostrato alla cassa: se nel frattempo è cambiato, il rimborso viene rifiutato
 */
export async function refundCash(transaction: Transaction, order: Order, amount: number, cashier: User): Promise<void> {
    const credit = getCredit(order);

    if(credit === 0)
        throw new RestException('There is nothing left to refund', undefined, 409);

    if(typeof amount !== 'number' || toCents(amount) !== toCents(credit))
        throw new RestException('The amount to refund has changed, check it again', undefined, 409);

    await addRefund(transaction, order, 'cash', credit, cashier);
}
