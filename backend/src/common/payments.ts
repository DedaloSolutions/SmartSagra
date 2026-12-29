import { Order, Payment, PlateAmount, User } from '../models';
import { PaymentMethod } from '../models/payment.model';
import { Transaction } from './Transaction';
import RestException from './RestException';

// I calcoli sono in centesimi, perché i numeri decimali perdono precisione
const toCents = (value: number): number => Math.round(value * 100);

const MAX_CENTS: number = 99999999;

/**
 * Calcola il totale di un ordine
 */
export function getTotal(plates: PlateAmount[]): number {
    return plates.reduce((acc, { amount, price }) => acc + amount * toCents(price), 0) / 100;
}

/**
 * Blocca un ordine e ne aggiorna i dati, così due pagamenti contemporanei non possono sommarsi
 */
export async function lockOrder({ manager }: Transaction, order: Order): Promise<void> {
    const { paid } = await manager.findOneOrFail(Order, { where: { id: order.id }, lock: { mode: 'pessimistic_write' } });

    order.paid = paid;
    order.plates = await manager.find(PlateAmount, { where: { orderId: order.id }, lock: { mode: 'pessimistic_write' } });
}

/**
 * Aggiorna quanto è stato pagato per un ordine, in base ai pagamenti non annullati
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
