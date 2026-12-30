import { OrderChange } from "./order.model";

// Importo che un cliente deve ancora ritirare in cassa
export default interface Refund {
    orderId: number,
    amount: number,
    changes: OrderChange[],

    // Assenti negli ordini fatti in cassa o non ancora portati a un tavolo
    customer?: string,
    group?: string,
    table?: string
}
