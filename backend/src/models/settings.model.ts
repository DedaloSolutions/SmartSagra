import { BaseEntity, Column, Entity, PrimaryColumn } from "typeorm";

// Impostazioni della sagra, salvate in un'unica riga creata dalla migrazione
@Entity()
export default class Settings extends BaseEntity {
    @PrimaryColumn()
    id: number;

    // Impedisce di inviare alla cucina gli ordini non ancora pagati
    @Column({ default: false })
    paymentRequired: boolean;


    static load(): Promise<Settings> {
        return Settings.findOneByOrFail({ id: 1 });
    }


    toJSON() {
        return {
            paymentRequired: this.paymentRequired
        }
    }
}
