import { BaseEntity, Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import PlateAmount from "./plate-amount.model";
import Group from "./group.model";
import User from "./user.model";

import decimalTransformer from "../common/decimalTransformer";

// Porzione finita in cucina e tolta dall'ordine, con il nome del piatto che l'ha sostituita
export interface OrderChange {
    name: string,
    replacement: string | null
}

@Entity()
export default class Order extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @CreateDateColumn()
    createdAt: Date;

    @DeleteDateColumn()
    deletedAt: Date;

    // Somma dei pagamenti non annullati, meno i rimborsi. Modificata solo da updatePaid
    @Column({ type: 'decimal', precision: 10, scale: 2, default: 0, update: false, transformer: decimalTransformer })
    paid: number;

    // Spiega al cliente e alla cassa perché il totale è cambiato. Modificata solo da OrderController.replacePlate
    @Column({ type: 'json', nullable: true, update: false })
    changes: OrderChange[] | null;

    @OneToMany(() => PlateAmount, (plate) => plate.order)
    plates: PlateAmount[];


    @Column()
    userId: number;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'userId' })
    user: User;


    @Column({ nullable: true, default: null })
    groupId: number;

    @ManyToOne(() => Group)
    @JoinColumn({ name: 'groupId' })
    group: Group;

    
    toJSON() {
        return {
            id: this.id,
            createdAt: this.createdAt,
            paid: this.paid,
            changes: this.changes ?? [],
            plates: (this.plates == undefined) ? undefined : this.plates,
            groupId: (this.groupId == undefined) ? undefined : this.groupId
        }
    }
}