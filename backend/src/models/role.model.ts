import { BaseEntity, Entity, PrimaryColumn } from "typeorm";

@Entity()
export default class Role extends BaseEntity {
    @PrimaryColumn()
    name: string;

    toJSON() {
        return this.name;
    }
}