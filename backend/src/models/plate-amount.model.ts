import { BaseEntity, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";
import Plate from "./plate.model";
import Order from "./order.model";

@Entity()
export default class PlateAmount extends BaseEntity {
    @Column()
    amount: number;

    @Column({ type: 'json' })
    info: Array<{ status: 'new' | 'sent' | 'delivered', notes: string }>;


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
            info: this.info
        }
    }
}