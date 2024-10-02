import Order from "./order.model";

export default interface Group {
    id: number,
    color: string,
    name: string,
    seats: number[],
    
    orders: Order[]
}