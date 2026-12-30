import { BaseEntity, Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import Order from "./order.model";
import User from "./user.model";

import decimalTransformer from "../common/decimalTransformer";

export type PaymentMethod = 'cash' | 'online';

@Entity()
export default class Payment extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'varchar' })
    method: PaymentMethod;

    // Negativo nei rimborsi
    @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
    amount: number;

    // Contanti consegnati dal cliente, da cui dipende il resto
    @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true, transformer: decimalTransformer })
    received: number | null;

    @CreateDateColumn()
    createdAt: Date;

    // I pagamenti annullati restano visibili nell'elenco
    @Column({ type: 'datetime', nullable: true })
    cancelledAt: Date | null;


    @Column()
    orderId: number;

    @ManyToOne(() => Order)
    @JoinColumn({ name: 'orderId' })
    order: Order;


    // Assente nei pagamenti fatti dal cliente nell'app
    @Column({ type: 'int', nullable: true })
    cashierId: number | null;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'cashierId' })
    cashier: User | null;


    toJSON() {
        return {
            id: this.id,
            orderId: this.orderId,
            method: this.method,
            amount: this.amount,
            received: this.received ?? undefined,
            createdAt: this.createdAt,
            cancelledAt: this.cancelledAt ?? undefined,
            cashier: (this.cashier == undefined) ? undefined : { id: this.cashier.id, name: this.cashier.name, surname: this.cashier.surname }
        }
    }
}
