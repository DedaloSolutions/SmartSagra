// 'unavailable' indica una porzione finita in cucina, che il cameriere deve sostituire o togliere
export type PlateStatus = 'new' | 'sent' | 'ready' | 'delivered' | 'unavailable';

export default interface PlateAmount {
    id: number,
    amount: number,
    info: Array<{
        status: PlateStatus,
        notes: string,
        offered?: number // Parte del prezzo offerta dalla sagra
    }>,

    // Nome e prezzo al momento dell'ordine, presenti solo negli ordini già inviati
    name?: string,
    price?: number
}