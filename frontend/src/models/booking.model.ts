export type BookingStatus = 'booked' | 'expired' | 'arrived' | 'cancelled';

export default interface Booking {
    id: number,
    day: string,
    startAt: string,
    endAt: string,
    people: number,
    name: string,
    phone?: string, // Solo nelle prenotazioni telefoniche
    table?: { id: number, name: string },

    // Presenti solo dopo l'arrivo o l'annullamento
    arrivedAt?: string,
    cancelledAt?: string
}

export interface Shift {
    day: string,
    startAt: string,
    endAt: string,
    available: boolean
}
