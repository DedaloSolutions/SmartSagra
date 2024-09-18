import Plate from "./plate.model";

export default interface Order {
    id: number,
    createdAt: string,
    plates: Array<Plate & { amount: number }>
}