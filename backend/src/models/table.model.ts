import { BaseEntity, Column, DeleteDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export default class Table extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column()
    seats: number;

    @Column()
    rotated: boolean;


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


    toJSON() {
        return {
            id: this.id,
            name: this.name,
            seats: this.seats,
            rotated: this.rotated,
            position: { x: this.positionX, y: this.positionY },
            size: { width: this.width, height: this.height }
        }
    }
}