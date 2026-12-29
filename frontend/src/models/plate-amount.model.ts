export type PlateStatus = 'new' | 'sent' | 'ready' | 'delivered';

export default interface PlateAmount {
    id: number,
    amount: number,
    info: Array<{
        status: PlateStatus,
        notes: string
    }>,

    // Nome e prezzo al momento dell'ordine, presenti solo negli ordini già inviati
    name?: string,
    price?: number
}