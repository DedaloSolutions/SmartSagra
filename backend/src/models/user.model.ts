import { BaseEntity, Entity, PrimaryGeneratedColumn, Column, QueryFailedError, ManyToOne, DeleteDateColumn, JoinColumn, In, OneToMany, Unique, IsNull, Not } from "typeorm";
import { getTransaction, Transaction } from "../common/Transaction";
import Session from "./session.model";
import Password from "./password.model";

import RestException from "../common/RestException";

import { File } from 'formidable';

import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import path from "path";
import generateRandomStr from "../common/generateRandomStr";
import { DEFAULT_LANGUAGE, Language } from "../common/language";

import Role from "./role.model";

@Entity()
export default class User extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string

    @Column()
    surname: string

    @Column()
    @Unique('email', [ 'email' ])
    email: string;

    @Column({ type: 'varchar', unique: true, default: null })
    email_token: string | null;

    @Column({ type: 'varchar', unique: true, default: null })
    recover_token: string | null;

    @Column({ type: 'timestamp', default: null })
    recover_expiresAt: Date | null;

    // Lingua delle email, aggiornata con quella scelta nell'app
    @Column({ type: 'varchar', length: 2, default: DEFAULT_LANGUAGE })
    language: Language;

    @DeleteDateColumn()
    deletedAt: Date;


    @Column()
    roleName: string;

    @ManyToOne(() => Role)
    @JoinColumn({ name: 'roleName' })
    role: Role;
    

    @OneToMany(() => Password, (password) => password.user )
    passwords: Password[];

    @OneToMany(() => Session, (session) => session.user)
    sessions: Session[];

    
    static async add({ name, surname, email, password, picture, language }: { name: string, surname: string, email: string, password?: string, picture?: File | '', language?: Language }, options?: { transaction?: Transaction, generatePassword?: boolean, role?: string }): Promise<User> {      
        // Nome
        if(name == undefined || name.trim().length === 0)
            throw new RestException('Insert a name', 'name', 400);

        // Cognome
        if(surname == undefined || surname.trim().length === 0)
            throw new RestException('Insert a surname', 'surname', 400);

        // Email
        if(email == undefined || email.trim().length === 0)
            throw new RestException('Insert a email', 'email', 400);
            
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
            throw new RestException('Invalid email format', 'email', 400);

        if(options?.generatePassword !== true) {
            // Password
            if(password == undefined)
                throw new RestException('Insert a password', 'password', 400);
            
            if(password.length < 8)
                throw new RestException('The new password must contain at least 8 characters', 'password', 400);

            if(!/[A-Z]/.test(password))
                throw new RestException('The new password must contain at least one capital letter', 'password', 400);
            
            if(!/[a-z]/.test(password))
                throw new RestException('The new password must contain at least one lowercase letter', 'password', 400);
            
            if(!/\d/.test(password))
                throw new RestException('The new password must contain at least one number', 'password', 400);

            if(!/[!@#$%^&*()_+{}\[\]:;<>,.?~\\/-]/.test(password))
                throw new RestException('The new password must contain at least one special character', 'password', 400);
        }

        // Ruolo
        const roleName = (options?.role == undefined) ? 'User' : options.role;
        const role = await Role.findOneBy({ name: roleName });

        if(role == undefined)
            throw new RestException('Role not found', undefined, 404);
        

        // Inizializzo una transazione
        const commitAfter: boolean = (options?.transaction == undefined);
        const transaction = (options?.transaction == undefined) ? await getTransaction() : options.transaction;

        // Destrutturo la transazione
        const { manager: entityManager, commit, rollback } = transaction;
        
        try {
            // Creo un nuovo utente
            const user = new User();
            user.name = name;
            user.surname = surname;
            user.email = email;
            user.role = role;
            user.language = language ?? DEFAULT_LANGUAGE;
            
            while(true) {
                try {
                    // Salvo il nuovo utente
                    await entityManager.save(user);
                } catch (exception) {
                    // Se l'eccezione è relativa alla query
                    if(exception instanceof QueryFailedError)
                        if(exception.message.startsWith('Duplicate entry') || exception.message.startsWith('ER_DUP_ENTRY')) {
                            let constraintName = exception.message.substring(0, exception.message.length - 1);
                            constraintName = constraintName.substring(constraintName.lastIndexOf('\'') + 1);

                            switch(constraintName) {
                                case 'email':
                                    // Sollevo un'eccezione
                                    throw new RestException('Email already used', 'email', 400);
                            }
                        }

                    // Rimbalzo l'eccezione
                    throw exception;
                }

                // Esco dal ciclo
                break;
            }
            
            // Se devo generare la password
            if(password == undefined || password.trim().length === 0)
                password = generateRandomStr(12);

            // Creo una nuova password
            const passwordObj = new Password();
            passwordObj.hash = bcrypt.hashSync(password);
            passwordObj.user = user;
            
            await entityManager.save(passwordObj);

            if(picture != undefined && picture != '') {
                // Costruisco il percorso del immagine profilo
                const fullPath = path.join(process.env.PROFILE_PICTURES_FOLDER!, user.id.toString());

                // Sposto l'immagine caricata
                fs.renameSync(picture.filepath, fullPath);

                // Modifico la funzione di rollback per eliminare anche il file
                transaction.rollback = async () => {
                    // Elimino il file
                    fs.unlinkSync(fullPath);

                    // Confermo il rollback
                    await rollback();
                }
            }

            // Confermo le modifiche al database
            if(commitAfter)
                await transaction.commit();

            // Restituisco l'utente
            return user;
        } catch (exception) {
            // Annullo la transazione
            if(commitAfter)
                await transaction.rollback();

            // Rimbalzo l'eccezione
            throw exception;
        }
    }

    async update({ name, surname, email, picture }: { name?: string, surname?: string, email?: string, picture?: '' | File }, options?: { transaction?: Transaction, role?: string }) {
        // Nome
        if(name != undefined) {
            if(name.trim().length === 0)
                throw new RestException('Missing name', undefined, 400);

            this.name = name;
        }

        // Cognome
        if(surname != undefined) {
            if(surname.trim().length === 0)
                throw new RestException('Missing surname', undefined, 400);

            this.surname = surname;
        }

        // Email
        if(email != undefined) {
            if(email.trim().length === 0)
                throw new RestException('Missing email', undefined, 400);

            if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
                throw new RestException('Invalid email format', 'email', 400);

            this.email = email;
        }

        // Ruolo
        if(options?.role != undefined) {
            const role = await Role.findOneBy({ name: options.role });

            if(role == undefined)
                throw new RestException('Role not found', undefined, 404);

            this.role = role;
        }

        // Inizializzo una transazione
        const commitAfter: boolean = (options?.transaction == undefined);
        const transaction = (options?.transaction == undefined) ? await getTransaction() : options.transaction;

        // Destrutturo la transazione
        const { manager: entityManager, commit, rollback } = transaction;

        try {
            try {
                // Salvo le modifiche all'utente
                await entityManager.save(this);
            } catch (exception) {
                // Se l'eccezione è relativa alla query
                if(exception instanceof QueryFailedError)
                    if(exception.message.startsWith('Duplicate entry') || exception.message.startsWith('ER_DUP_ENTRY')) {
                        let field = exception.message.substring(0, exception.message.length - 1);
                        field = field.substring(field.lastIndexOf('\'') + 1);
    
                        switch(field) {
                            case 'email':
                                throw new RestException('Email already used', 'email', 400);
                        }
                    }
    
                // Rimbalzo l'eccezione
                throw exception;
            }
    
            // Se è presente una nuova immagine di profilo
            if(picture !== undefined) {
                // Costruisco il percorso del immagine profilo
                const fullPath = path.join(process.env.PROFILE_PICTURES_FOLDER!, this.id.toString());
    
                if(picture === '') {
                    // Controllo se l'immagine esiste
                    if(fs.existsSync(fullPath)) {
                        // Modifico la funzione di commit per eliminare l'immagine
                        transaction.commit = async () => {
                            // Confermo le modifiche al database
                            await commit();
        
                            // Elimino l'immagine profilo
                            fs.unlinkSync(fullPath);
                        }
                    }
                } else {
                    // Modifico la funzione di commit per spostare la nuova immagine
                    transaction.commit = async () => {
                        // Confermo le modifiche al database
                        await commit();
    
                        // Controllo se esiste già un'immagine precedente
                        if(fs.existsSync(fullPath))
                            // Elimino l'immagine
                            fs.unlinkSync(fullPath);
    
                        // Sposto l'immagine caricata
                        fs.renameSync(picture.filepath, fullPath);
                    }
                }
            }

            // Confermo le modifiche al database
            if(commitAfter)
                await transaction.commit();
        } catch (exception) {
            // Annullo la transazione
            if(commitAfter)
                await transaction.rollback();

            // Rimbalzo l'eccezione
            throw exception;
        }
    }

    async changePassword(newPassword: string, transaction?: Transaction, validate: boolean = true, currentSessionId?: number) {
        if(typeof newPassword !== 'string' || newPassword.length === 0)
            throw new RestException('Insert the new password', 'newPassword', 400);

        // Inizializzo una transazione
        const commitAfter: boolean = (transaction == undefined);
        transaction = (transaction == undefined) ? await getTransaction() : transaction;

        try {
            // Se le password non sono caricate
            if(this.passwords == undefined)
                // Le carico
                this.passwords = await transaction.manager.find(Password, {
                    where: { userId: this.id },
                    order: { createdAt: 'DESC' }
                });
            else
                // Mi assicuro che le password siano in ordine
                this.passwords.sort(({ createdAt: a }, { createdAt: b }) => b.getTime() - a.getTime())
            

            // Valido la nuova password
            if(validate) {
                for(const password of this.passwords)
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
            }

            // Inserisco la nuova password
            const password = new Password();
            password.hash = bcrypt.hashSync(newPassword);
            password.user = this;
            await transaction.manager.save(password);

            // Conservo solo le cinque password più recenti
            if(this.passwords.length > 4)
                for(let i=4; i<this.passwords.length; i++)
                    await transaction.manager.remove(this.passwords[i]);

            // Un eventuale link di recupero non è più valido
            this.recover_token = null;
            this.recover_expiresAt = null;
            await transaction.manager.update(User, { id: this.id }, { recover_token: null, recover_expiresAt: null });

            // Chiudo le altre sessioni dell'utente, che potrebbero non essere sue
            await transaction.manager.update(Session, {
                userId: this.id,
                logoutAt: IsNull(),
                ...(currentSessionId == undefined ? {} : { id: Not(currentSessionId) })
            }, { logoutAt: new Date() });

            // Se devo confermare le modifiche
            if(commitAfter)
                // Confermo la transaction
                await transaction.commit();
        } catch (exception) {
            // Se devo annullare le modifiche
            if(commitAfter)
                await transaction.rollback();

            // Rimbalzo l'eccezione
            throw exception;
        }
    }
    

    toJSON() {
        return {
            id: this.id,
            name: this.name,
            surname: this.surname,
            email: this.email,
            role: this.roleName
        }
    }
}