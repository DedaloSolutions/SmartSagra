export default interface PlateAmount {
    id: number,
    amount: number,
    info: Array<{
        status: 'new' | 'sent' | 'delivered',
        notes: string
    }>,

    // Nome e prezzo al momento dell'ordine, presenti solo negli ordini già inviati
    name?: string,
    price?: number
}