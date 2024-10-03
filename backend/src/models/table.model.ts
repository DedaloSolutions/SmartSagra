import { BaseEntity, Column, DeleteDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import Group from "./group.model";

@Entity()
export default class Table extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column()
    rotated: boolean;

    @Column({ type: 'json' })
    seats: Array<number | null>;


    @Column()
    positionX: number;

    @Column()
    positionY: number;


    @Column()
    width: number;

    @Column()
    height: number;


    @DeleteDateColumn()
    deletedAt: Date;


    @OneToMany(() => Group, (group) => group.table)
    groups: Group[];


    toJSON() {
        return {
            id: this.id,
            name: this.name,
            seats: this.seats,
            rotated: this.rotated,
            position: { x: this.positionX, y: this.positionY },
            size: { width: this.width, height: this.height },

            groups: (this.groups == undefined) ? undefined : this.groups
        }
    }
}