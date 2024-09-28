import { BaseEntity, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import PlateAmount from "./plate-amount.model";

@Entity()
export default class Order extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @CreateDateColumn()
    createdAt: Date;

    @OneToMany(() => PlateAmount, (plate) => plate.order)
    plates: PlateAmount[];

    
    toJSON() {
        return {
            id: this.id,
            createdAt: this.createdAt,
            plates: this.plates
        }
    }
}