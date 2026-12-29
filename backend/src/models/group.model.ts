import { BaseEntity, Column, DeleteDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import Table from "./table.model";
import Order from "./order.model";

@Entity()
export default class Group extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column()
    color: string;

    // Persone previste dalla prenotazione, assente per chi arriva senza
    @Column({ type: 'int', nullable: true })
    people: number | null;

    @DeleteDateColumn()
    deletedAt: Date;


    @OneToMany(() => Order, (order) => order.group)
    orders: Order[];


    @Column()
    tableId: number;

    @ManyToOne(() => Table)
    @JoinColumn({ name: 'tableId' })
    table: Table;


    toJSON() {
        return {
            id: this.id, 
            name: this.name,
            color: this.color,
            people: this.people ?? undefined,
            tableId: this.tableId,
            orders: (this.orders == undefined) ? undefined : this.orders
        }
    }
}