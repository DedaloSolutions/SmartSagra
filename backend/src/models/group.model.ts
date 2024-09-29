import { BaseEntity, Column, DeleteDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import Order from "./order.model";

@Entity()
export default class Group extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column()
    color: string;

    @DeleteDateColumn()
    deletedAt: Date;

    @OneToMany(() => Order, (order) => order.group)
    orders: Order[];


    toJSON() {
        return {
            id: this.id,
            name: this.name,
            color: this.color,
            orders: this.orders
        }
    }
}