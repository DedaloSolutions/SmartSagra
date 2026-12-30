export default interface Payment {
    id: number,
    orderId: number,
    method: 'cash' | 'online',
    amount: number, // Negativo nei rimborsi
    createdAt: string,

    // Contanti consegnati dal cliente
    received?: number,

    // Presente solo nei pagamenti annullati
    cancelledAt?: string,

    // Assente nei pagamenti fatti nell'app
    cashier?: { id: number, name: string, surname: string }
}
