import { BaseEntity, Column, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import Category from "./category.model";

import { Allergen } from "../common/allergens";
import decimalTransformer from "../common/decimalTransformer";

@Entity()
export default class Plate extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
    price: number;

    @Column({ length: 500, default: '' })
    description: string;

    @Column({ type: 'json' })
    allergens: Allergen[];

    @Column({ default: false })
    soldOut: boolean;

    @Column({ default: 0 })
    position: number; // All'interno della categoria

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
            description: this.description,
            allergens: this.allergens,
            soldOut: this.soldOut,
            categoryId: this.categoryId
        }
    }
}