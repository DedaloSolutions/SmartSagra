import { Order, Payment, PlateAmount } from '../models';
import { getOffered } from './payments';
import { PLACE_ID } from './place';

export const MAX_REPORT_DAYS: number = 92;

const MAX_PLATES: number = 10;

const pad = (value: number): string => value.toString().padStart(2, '0');
const toDay = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Le somme del database sono esatte, ma vengono restituite come testo
const toNumber = (value: string | null): number => Number(value ?? 0);

// Le somme fatte qui vengono arrotondate al centesimo
const round = (value: number): number => Math.round(value * 100) / 100;

/**
 * Riepilogo degli incassi e degli ordini di uno o più giorni
 * @param from Mezzanotte del primo giorno
 */
export async function getReport(from: Date, days: number) {
    const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
    const range = { from, to };

    const [ payments, cashiers, hours, orders, totals, plates, open ] = await Promise.all([
        Payment.createQueryBuilder('payment')
               .select('payment.method', 'method')
               .addSelect('payment.cancelledAt IS NOT NULL', 'cancelled')
               .addSelect('payment.amount < 0', 'refund')
               .addSelect('COUNT(*)', 'count')
               .addSelect('SUM(payment.amount)', 'amount')
               .where('payment.createdAt >= :from AND payment.createdAt < :to', range)
               .groupBy('payment.method')
               .addGroupBy('cancelled')
               .addGroupBy('refund')
               .getRawMany<{ method: string, cancelled: string, refund: string, count: string, amount: string }>(),

        // Contanti di ogni cassiere meno i rimborsi, compresi quelli eliminati
        Payment.createQueryBuilder('payment')
               .withDeleted()
               .innerJoin('payment.cashier', 'cashier')
               .select('cashier.id', 'id')
               .addSelect('cashier.name', 'name')
               .addSelect('cashier.surname', 'surname')
               .addSelect('SUM(payment.amount > 0)', 'count')
               .addSelect('SUM(payment.amount)', 'amount')
               .where('payment.createdAt >= :from AND payment.createdAt < :to', range)
               .andWhere("payment.method = 'cash' AND payment.cancelledAt IS NULL")
               .groupBy('cashier.id')
               .orderBy('SUM(payment.amount)', 'DESC')
               .getRawMany<{ id: number, name: string, surname: string, count: string, amount: string }>(),

        // Raggruppo per ora in UTC, e solo dopo converto nel fuso orario del server
        Payment.createQueryBuilder('payment')
               .select("DATE_FORMAT(payment.createdAt, '%Y-%m-%dT%H:00:00Z')", 'hour')
               .addSelect('SUM(payment.amount)', 'amount')
               .where('payment.createdAt >= :from AND payment.createdAt < :to', range)
               .andWhere('payment.cancelledAt IS NULL')
               .groupBy('hour')
               .orderBy('hour')
               .getRawMany<{ hour: string, amount: string }>(),

        Order.createQueryBuilder('order')
             .select('COUNT(*)', 'count')
             .where('order.createdAt >= :from AND order.createdAt < :to', range)
             .getRawOne<{ count: string }>(),

        PlateAmount.createQueryBuilder('item')
                   .innerJoin('item.order', 'order', 'order.deletedAt IS NULL')
                   .select('SUM(item.amount * item.price)', 'total')
                   .addSelect('SUM(IF(item.plateId = :placeId, item.amount, 0))', 'covers')
                   .where('order.createdAt >= :from AND order.createdAt < :to', range)
                   .setParameter('placeId', PLACE_ID)
                   .getRawOne<{ total: string | null, covers: string | null }>(),

        // Il coperto non è un piatto venduto. Uso il nome attuale, anche se il piatto è stato eliminato
        PlateAmount.createQueryBuilder('item')
                   .withDeleted()
                   .innerJoin('item.order', 'order', 'order.deletedAt IS NULL')
                   .innerJoin('item.plate', 'plate')
                   .select('plate.id', 'id')
                   .addSelect('plate.name', 'name')
                   .addSelect('SUM(item.amount)', 'amount')
                   .addSelect('SUM(item.amount * item.price)', 'total')
                   .where('order.createdAt >= :from AND order.createdAt < :to', range)
                   .andWhere('item.plateId != :placeId', { placeId: PLACE_ID })
                   .groupBy('plate.id')
                   .orderBy('SUM(item.amount)', 'DESC')
                   .addOrderBy('total', 'DESC')
                   .limit(MAX_PLATES)
                   .getRawMany<{ id: number, name: string, amount: string, total: string }>(),

        // Ordini in cui il pagato è diverso dal totale: comprende quelli con una parte offerta, salvata nelle porzioni
        Order.createQueryBuilder('order')
             .leftJoin('order.plates', 'item')
             .select('order.id', 'id')
             .addSelect('order.paid', 'paid')
             .addSelect('COALESCE(SUM(item.amount * item.price), 0)', 'total')
             .where('order.createdAt >= :from AND order.createdAt < :to', range)
             .groupBy('order.id')
             .having('order.paid != COALESCE(SUM(item.amount * item.price), 0)')
             .getRawMany<{ id: number, paid: string, total: string }>()
    ]);

    const offered = await getOfferedByOrder(range);
    const balances = open.map(({ id, paid, total }) => round(Number(total) - (offered[id] ?? 0) - Number(paid)));
    const offeredTotal = round(Object.values(offered).reduce((acc, amount) => acc + amount, 0));

    const sum = (key: 'count' | 'amount', cancelled: boolean, { method, refund }: { method?: string, refund?: boolean } = {}): number => round(
        payments.filter((row) => (Number(row.cancelled) === 1) === cancelled && (method == undefined || row.method === method) && (refund == undefined || (Number(row.refund) === 1) === refund))
                .reduce((acc, row) => acc + Number(row[key]), 0)
    );

    const orderedTotal = round(toNumber(totals?.total ?? null) - offeredTotal);

    return {
        revenue: {
            total: sum('amount', false),
            cash: sum('amount', false, { method: 'cash' }),
            online: sum('amount', false, { method: 'online' }),
            count: sum('count', false, { refund: false })
        },
        cancelled: { count: sum('count', true, { refund: false }), amount: sum('amount', true, { refund: false }) },
        refunds: {
            count: sum('count', false, { refund: true }),
            amount: Math.abs(sum('amount', false, { refund: true })),
            // Rimborsi che i clienti non hanno ancora ritirato in cassa
            pending: round(balances.reduce((acc, balance) => acc + Math.max(0, -balance), 0))
        },
        orders: {
            count: toNumber(orders?.count ?? null),
            covers: toNumber(totals?.covers ?? null),
            total: orderedTotal,
            offered: offeredTotal,
            due: round(balances.reduce((acc, balance) => acc + Math.max(0, balance), 0))
        },
        trend: getTrend(from, days, hours.map(({ hour, amount }) => ({ date: new Date(hour), amount: Number(amount) }))),
        plates: plates.map(({ id, name, amount, total }) => ({ id, name, amount: Number(amount), total: Number(total) })),
        cashiers: cashiers.map(({ id, name, surname, count, amount }) => ({ id, name, surname, count: Number(count), amount: Number(amount) }))
    };
}

/**
 * Differenze di prezzo offerte dalla sagra nei piatti sostituiti, per ordine
 */
async function getOfferedByOrder(range: { from: Date, to: Date }): Promise<{ [orderId: number]: number }> {
    const items = await PlateAmount.createQueryBuilder('item')
                                   .innerJoin('item.order', 'order', 'order.deletedAt IS NULL')
                                   .where('order.createdAt >= :from AND order.createdAt < :to', range)
                                   .andWhere(`item.info LIKE '%"offered"%'`)
                                   .getMany();

    return items.reduce((acc, { orderId, info }) => ({ ...acc, [orderId]: round((acc[orderId] ?? 0) + getOffered(info)) }), {} as { [orderId: number]: number });
}

/**
 * Incassi per ora, se il giorno è uno solo, oppure per giorno. Comprende anche gli intervalli senza incassi
 */
function getTrend(from: Date, days: number, hours: Array<{ date: Date, amount: number }>) {
    const amounts: { [key: string]: number } = {};
    const getKey = (date: Date): string => (days === 1) ? pad(date.getHours()) + ':00' : toDay(date);

    for(const { date, amount } of hours)
        amounts[getKey(date)] = (amounts[getKey(date)] ?? 0) + amount;

    let keys: string[] = [];

    if(days > 1)
        keys = Array.from({ length: days }, (_, i) => toDay(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)));
    else if(hours.length > 0) {
        // Mostro solo le ore tra il primo e l'ultimo incasso
        const first = hours[0].date.getHours();
        const last = hours[hours.length - 1].date.getHours();

        keys = Array.from({ length: last - first + 1 }, (_, i) => pad(first + i) + ':00');
    }

    return keys.map((key) => ({ at: key, amount: round(amounts[key] ?? 0) }));
}
