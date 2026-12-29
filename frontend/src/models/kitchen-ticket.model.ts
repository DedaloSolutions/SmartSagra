export interface KitchenPlate {
    plateId: number,
    index: number,
    name: string,
    category: string,
    status: 'sent' | 'ready',
    notes: string,
    sentAt?: string
}

export default interface KitchenTicket {
    orderId: number,
    table: string,
    group: { name: string, color: string },
    plates: KitchenPlate[]
}
