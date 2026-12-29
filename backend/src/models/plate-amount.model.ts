import { BaseEntity, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";
import Plate from "./plate.model";
import Order from "./order.model";

import decimalTransformer from "../common/decimalTransformer";

@Entity()
export default class PlateAmount extends BaseEntity {
    @Column()
    amount: number;

    @Column({ type: 'json' })
    info: Array<{ status: 'new' | 'sent' | 'delivered', notes: string }>;

    // Nome e prezzo al momento dell'ordine, indipendenti dalle modifiche successive al piatto
    @Column()
    name: string;

    @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
    price: number;


    @PrimaryColumn()
    orderId: number;

    @ManyToOne(() => Order)
    order: Order;


    @PrimaryColumn()
    plateId: number;

    @ManyToOne(() => Plate)
    @JoinColumn({ name: 'plateId' })
    plate: Plate;


    toJSON() {
        return {
            id: this.plateId,
            amount: this.amount,
            info: this.info,
            name: this.name,
            price: this.price
        }
    }
}