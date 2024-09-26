export default interface Order {
    id: number,
    createdAt: string,
    plates: Array<{ id: number, amount: number }>
}