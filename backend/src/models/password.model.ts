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

    public static async change(user: User, newPassword: string, passwords: Password[], transaction: Transaction) {
        // Valido la nuova password
        for(const password of passwords)
            if(bcrypt.compareSync(newPassword, password.hash))
                throw new RestException('Avoid using a password similar to the last five you used', 'newPassword', 400);

        if(newPassword.length < 8)
            throw new RestException('The new password must contain at least 8 characters', 'newPassword', 400);

        if(!/[A-Z]/.test(newPassword))
            throw new RestException('The new password must contain at least one capital letter', 'newPassword', 400);
        
        if(!/[a-z]/.test(newPassword))
            throw new RestException('The new password must contain at least one lowercase letter', 'newPassword', 400);
        
        if(!/\d/.test(newPassword))
            throw new RestException('The new password must contain at least one number', 'newPassword', 400);

        if(!/[!@#$%^&*()_+{}\[\]:;<>,.?~\\/-]/.test(newPassword))
            throw new RestException('The new password must contain at least one special character', 'newPassword', 400);

        // Inserisco la nuova password
        const password = new Password();
        password.hash = bcrypt.hashSync(newPassword);
        password.user = user;
        await transaction.manager.save(password);

        // Conservo solo le cinque password più recenti
        if(passwords.length > 4)
            for(let i=4; i<passwords.length; i++)
                await transaction.manager.remove(passwords[i]);
    }
}