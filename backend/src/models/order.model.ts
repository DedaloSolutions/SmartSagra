import { BaseEntity, Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import PlateAmount from "./plate-amount.model";
import Group from "./group.model";

@Entity()
export default class Order extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @CreateDateColumn()
    createdAt: Date;

    @OneToMany(() => PlateAmount, (plate) => plate.order)
    plates: PlateAmount[];


    @Column()
    groupId: number;

    @ManyToOne(() => Group)
    @JoinColumn({ name: 'groupId' })
    group: Group;

    
    toJSON() {
        return {
            id: this.id,
            createdAt: this.createdAt,
            plates: this.plates,
            group: this.group
        }
    }
}