import { BaseEntity, Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import PlateAmount from "./plate-amount.model";
import Group from "./group.model";
import User from "./user.model";

@Entity()
export default class Order extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @CreateDateColumn()
    createdAt: Date;

    @DeleteDateColumn()
    deletedAt: Date;

    @OneToMany(() => PlateAmount, (plate) => plate.order)
    plates: PlateAmount[];


    @Column()
    userId: number;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'userId' })
    user: User;


    @Column({ nullable: true, default: null })
    groupId: number;

    @ManyToOne(() => Group)
    @JoinColumn({ name: 'groupId' })
    group: Group;

    
    toJSON() {
        return {
            id: this.id,
            createdAt: this.createdAt,
            plates: (this.plates == undefined) ? undefined : this.plates,
            groupId: (this.groupId == undefined) ? undefined : this.groupId
        }
    }
}