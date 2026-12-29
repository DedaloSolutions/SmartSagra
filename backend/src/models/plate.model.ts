import { BaseEntity, Column, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import Category from "./category.model";

import decimalTransformer from "../common/decimalTransformer";

@Entity()
export default class Plate extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
    price: number;

    @DeleteDateColumn()
    deletedAt: Date;


    @Column()
    categoryId: number;

    @ManyToOne(() => Category)
    @JoinColumn({ name: 'categoryId' })
    category: Category;


    toJSON() {
        return {
            id: this.id,
            name: this.name,
            price: this.price,
            categoryId: this.categoryId
        }
    }
}