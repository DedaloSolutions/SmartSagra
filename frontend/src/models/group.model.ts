import Order from "./order.model";

export default interface Group {
    id: number,
    color: string,
    name: string,
    tableId: number,
    people?: number, // Presente solo per i gruppi arrivati con una prenotazione
    
    orders: Order[]
}