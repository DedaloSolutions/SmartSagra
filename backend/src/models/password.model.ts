import { BaseEntity, Entity, PrimaryColumn, ManyToOne, CreateDateColumn, JoinColumn } from "typeorm";
import { Transaction } from "../common/Transaction";
import User from "./user.model";

import bcrypt from 'bcryptjs';
import RestException from "../common/RestException";

@Entity()
export default class Password extends BaseEntity {
    @PrimaryColumn()
    hash: string;

    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;
    

    @PrimaryColumn()
    userId: number;

    @ManyToOne(() => User, (user) => user.passwords)
    @JoinColumn({ name: 'userId' })
    user: User;


    compare(rawPassword: string): boolean {
        return bcrypt.compareSync(rawPassword, this.hash);
    }
}