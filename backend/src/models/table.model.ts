import { BaseEntity, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export default class Table extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    
    
    toJSON() {
        return {
            id: this.id,
            
        }
    }
}