import { BaseEntity, Column, DeleteDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export default class Category extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column({ default: 0 })
    position: number;

    @DeleteDateColumn()
    deletedAt: Date;


    toJSON() {
        return {
            id: this.id,
            name: this.name
        }
    }
}