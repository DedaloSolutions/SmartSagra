import { BaseEntity, Column, Entity, PrimaryColumn } from "typeorm";

// Impostazioni della sagra, salvate in un'unica riga creata dalla migrazione
@Entity()
export default class Settings extends BaseEntity {
    @PrimaryColumn()
    id: number;

    // Impedisce di inviare alla cucina gli ordini non ancora pagati
    @Column({ default: false })
    paymentRequired: boolean;

    // Da spento, le prenotazioni non sono visibili e non tengono occupati i tavoli
    @Column({ default: true })
    bookingsEnabled: boolean;

    // Giorni della sagra, nel formato AAAA-MM-GG
    @Column({ type: 'json' })
    days: string[];

    // Orari di apertura e di chiusura, che può essere dopo la mezzanotte
    @Column({ length: 5, default: '19:00' })
    openAt: string;

    @Column({ length: 5, default: '23:30' })
    closeAt: string;

    // Durata dei turni, in minuti
    @Column({ default: 90 })
    shiftDuration: number;

    // Percentuale dei posti che si possono prenotare: gli altri restano per chi arriva senza prenotazione
    @Column({ default: 50 })
    bookableQuota: number;

    // Minuti di ritardo dopo i quali i posti prenotati vengono liberati
    @Column({ default: 20 })
    holdMinutes: number;


    static load(): Promise<Settings> {
        return Settings.findOneByOrFail({ id: 1 });
    }


    toJSON() {
        return {
            paymentRequired: this.paymentRequired,
            bookingsEnabled: this.bookingsEnabled,
            days: this.days,
            openAt: this.openAt,
            closeAt: this.closeAt,
            shiftDuration: this.shiftDuration,
            bookableQuota: this.bookableQuota,
            holdMinutes: this.holdMinutes
        }
    }
}
