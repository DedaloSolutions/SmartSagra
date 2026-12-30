export default interface Settings {
    // Impedisce di inviare alla cucina gli ordini non ancora pagati
    paymentRequired: boolean,

    // Da spento, le prenotazioni non sono visibili
    bookingsEnabled: boolean,

    // Giorni della sagra, nel formato AAAA-MM-GG
    days: string[],

    // Orari di apertura e chiusura, nel formato HH:MM
    openAt: string,
    closeAt: string,

    // Durata dei turni, in minuti
    shiftDuration: number,

    // Percentuale dei posti prenotabili
    bookableQuota: number,

    // Minuti di ritardo dopo i quali i posti vengono liberati
    holdMinutes: number
}
