import { BaseEntity, Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import Group from "./group.model";
import Table from "./table.model";
import User from "./user.model";

@Entity()
export default class Booking extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    // Giorno della sagra: un turno dopo la mezzanotte appartiene al giorno precedente
    @Column({ length: 10 })
    day: string;

    @Column({ type: 'datetime' })
    startAt: Date;

    @Column({ type: 'datetime' })
    endAt: Date;

    @Column()
    people: number;

    // Nome del cliente al momento della prenotazione
    @Column()
    name: string;

    // Recapito, chiesto solo per le prenotazioni telefoniche
    @Column({ type: 'varchar', length: 30, nullable: true })
    phone: string | null;

    @CreateDateColumn()
    createdAt: Date;

    @Column({ type: 'datetime', nullable: true })
    arrivedAt: Date | null;

    @Column({ type: 'datetime', nullable: true })
    cancelledAt: Date | null;


    // Assente nelle prenotazioni telefoniche
    @Column({ type: 'int', nullable: true })
    userId: number | null;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'userId' })
    user: User | null;


    @Column()
    tableId: number;

    @ManyToOne(() => Table)
    @JoinColumn({ name: 'tableId' })
    table: Table;


    // Gruppo creato all'arrivo
    @Column({ type: 'int', nullable: true })
    groupId: number | null;

    @ManyToOne(() => Group)
    @JoinColumn({ name: 'groupId' })
    group: Group | null;


    toJSON() {
        return {
            id: this.id,
            day: this.day,
            startAt: this.startAt,
            endAt: this.endAt,
            people: this.people,
            name: this.name,
            phone: this.phone ?? undefined,
            arrivedAt: this.arrivedAt ?? undefined,
            cancelledAt: this.cancelledAt ?? undefined,
            table: (this.table == undefined) ? undefined : { id: this.table.id, name: this.table.name }
        }
    }
}
