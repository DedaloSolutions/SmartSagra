import { BaseEntity, Entity, PrimaryGeneratedColumn, Column, QueryFailedError, ManyToOne, DeleteDateColumn, JoinColumn, In, OneToMany, Unique } from "typeorm";
import { getTransaction, Transaction } from "../common/Transaction";
import Session from "./session.model";
import Password from "./password.model";

import RestException from "../common/RestException";


import { File } from 'formidable';

import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import path from "path";
import generateRandomStr from "../common/generateRandomStr";

import { Mail } from "../channels";

@Entity()
export default class User extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string

    @Column()
    surname: string

    @Column()
    email: string;

    @Column({ type: 'varchar', unique: true, default: null })
    email_token: string | null;

    @Column({ type: 'varchar', unique: true, default: null })
    recover_token: string | null;

    @DeleteDateColumn()
    deletedAt: Date;
    

    @OneToMany(() => Password, (password) => password.user )
    passwords: Password[];

    @OneToMany(() => Session, (session) => session.user)
    sessions: Session[];


    /*
    static async getOrCreate({ name, surname, fiscalCode, cellphone, address, email, username, password, picture }: { name: string, surname: string, fiscalCode: string, cellphone: string, address: string, email: string, username?: string, password?: string, picture?: File | '' }, options?: { transaction?: Transaction, generateCredentials?: boolean }): Promise<{ profile: Profile, password?: string }> {      
        // Codice fiscale
        if(fiscalCode == undefined || fiscalCode.trim().length === 0)
            throw new RestException('Insert the fiscalCode', 'fiscalCode', 400);
        
        if(!/^[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z0-9]{4}[A-Z]$/.test(fiscalCode.trim()))
            throw new RestException('Invalid fiscal code format', 'fiscalCode', 400);


        // Ottengo il profilo dal database 
        let profile = await Profile.findOne({ where: { fiscalCode } });

        // Se esiste, lo restituisco
        if(profile != undefined)
            return { profile };


        // Nome
        if(name == undefined || name.trim().length === 0)
            throw new RestException('Insert a name', 'name', 400);

        // Cognome
        if(surname == undefined || surname.trim().length === 0)
            throw new RestException('Insert a surname', 'surname', 400);

        // Telefono cellulare
        if(cellphone == undefined || cellphone.trim().length === 0)
            throw new RestException('Insert a cellphone', 'cellphone', 400);

        // Indirizzo
        if(address == undefined || address.trim().length === 0)
            throw new RestException('Insert an address', 'address', 400);

        // Email
        if(email == undefined || email.trim().length === 0)
            throw new RestException('Insert a email', 'email', 400);
            
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
            throw new RestException('Invalid email format', 'email', 400);

        if(options?.generateCredentials !== true) {
            // Username
            if(username == undefined || username.trim().length === 0)
                throw new RestException('Insert a username', 'username', 400);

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
        

        // Inizializzo una transazione
        const commitAfter: boolean = (options?.transaction == undefined);
        const transaction = (options?.transaction == undefined) ? await getTransaction() : options.transaction;

        // Destrutturo la transazione
        const { manager: entityManager, commit, rollback } = transaction;
        
        try {
            // Calcola l'anno di nascita
            const now = new Date();
            const anno = Number.parseInt(fiscalCode.substring(6, 8));
            const annoCorrente = Number.parseInt(now.getFullYear().toString().substring(2));
            const secoloCorrente = Number.parseInt(now.getFullYear().toString().substring(0, 2) + '00');
            const secoloScorso = secoloCorrente - 100;

            const annoCompleto = ((anno >= 0 && anno <= annoCorrente) ? secoloCorrente : secoloScorso) + anno;

            // Array di username in caso di generazione automatica
            const usernames: string[] = [`${name}.${surname}`, `${name}.${surname}.${annoCompleto}`].map( s => s.toLowerCase().replace(/[^a-zA-Z0-9.-]/g, '') );
            const generateUsername: boolean = (username == undefined || username.trim().length === 0);
            let attempt: number = 0;

            // Creo un nuovo utente
            profile = new Profile();
            profile.name = name;
            profile.surname = surname;
            profile.fiscalCode = fiscalCode;
            profile.cellphone = cellphone;
            profile.address = address;
            profile.email = email;
            profile.username = generateUsername ? usernames[0] : username!;

            while(true) {
                try {
                    // Salvo il nuovo utente
                    await entityManager.save(profile);
                } catch (exception) {
                    // Se l'eccezione è relativa alla query
                    if(exception instanceof QueryFailedError)
                        if(exception.message.startsWith('Duplicate entry') || exception.message.startsWith('ER_DUP_ENTRY')) {
                            let constraintName = exception.message.substring(0, exception.message.length - 1);
                            constraintName = constraintName.substring(constraintName.lastIndexOf('\'') + 1);

                            switch(constraintName) {
                                case 'username':
                                    // Se devo generare le credenziali e nessun nome utente è stato specificato
                                    if(generateUsername) {
                                        // Incremento il tentativo corrente
                                        attempt++;

                                        // Se c'è un nome utente pre-generato
                                        if(attempt < usernames.length)
                                            // Aggiorno il nome utente
                                            profile.username = usernames[attempt];
                                        else
                                            // Genero un nome utente casuale a partire dal nome utente predefinito
                                            profile.username = usernames[0] + '.' + generateRandomStr(3, '0123456789');

                                        // Tento nuovamente il salvataggio
                                        continue;
                                    } 
                                    
                                    // Altrimenti sollevo un'eccezione
                                    throw new RestException('Username already used', 'username', 400);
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
            passwordObj.profile = profile;
            
            await entityManager.save(passwordObj);

            if(picture != undefined && picture != '') {
                // Costruisco il percorso del immagine profilo
                const fullPath = path.join(process.env.PROFILE_PICTURES_FOLDER!, profile.id.toString());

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

            // Restituisco il profilo
            return { profile, password };
        } catch (exception) {
            // Annullo la transazione
            if(commitAfter)
                await transaction.rollback();

            // Rimbalzo l'eccezione
            throw exception;
        }
    }

    static async add(body: { name: string, surname: string, fiscalCode: string, cellphone: string, address: string, email: string, username: string, password: string, picture?: File | '', aslId?: string, districtIds?: string[] }, roleName: 'Operator' | 'Patient' | 'Administrator', properties: { [key: string]: any } = {}, options?: { transaction?: Transaction, generateCredentials?: boolean, sendMail?: boolean }) {      
        // Codice fiscale
        const { fiscalCode } = body;

        if(fiscalCode == undefined || fiscalCode.trim().length === 0)
            throw new RestException('Insert the fiscalCode', 'fiscalCode', 400);
        
        if(!/^[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]$/.test(fiscalCode.trim()))
            throw new RestException('Invalid fiscal code format', 'fiscalCode', 400);

        // Controllo se esiste già l'utente con questo ruolo
        const user = await User.findOne({
            relations: [ 'profile' ],
            where: {
                roleName,
                profile: { fiscalCode }
            }
        });

        if(user != undefined)
            throw new RestException('There is already this user with this role', undefined, 400);

        
        // Valido ASL
        const aslIdStr = body.aslId;
        const aslId = Number.parseInt(aslIdStr || 'NaN');

        if(Number.isNaN(aslId) || aslId < 1)
            throw new RestException('Invalid asl id', undefined, 400);

        const asl = await Asl.findOneBy({ id: aslId });

        if(asl == undefined)
            throw new RestException('Asl not found', undefined, 404);


        // Valido i distretti
        const districtIdsStr = body.districtIds;

        if(!Array.isArray(districtIdsStr))
            throw new RestException('Invalid district ids', undefined, 400);

        if(districtIdsStr.length === 0)
            throw new RestException('Invalid district ids', undefined, 400);

        const districtIds = districtIdsStr.map(Number.parseInt);

        if(districtIds.some((id) => Number.isNaN(id) || id < 1 ))
            throw new RestException('Invalid districts ids', undefined, 400);

        const districts = await District.findBy({ id: In(districtIds), aslId });

        if(districtIdsStr.length !== districts.length)
            throw new RestException('Some district not found', undefined, 404);


        // Inizializzo una transazione
        const commitAfter: boolean = (options?.transaction == undefined);
        const transaction = (options?.transaction == undefined) ? await getTransaction() : options.transaction;

        try {
            // Ottengo il ruolo
            const role = await Role.findOneOrFail(({ where: { name: roleName } }));

            // Ottengo il profilo
            const { profile, password } = await Profile.getOrCreate(body, { ...options, transaction });

            // Creo un nuovo utente
            const user = new User();
            user.role = role;
            user.profile = profile;
            user.properties = properties;
            user.asl = asl;
            user.districts = districts;
            await transaction.manager.save(user);

            
            // Creo il repository privato
            await Repository.add('private', user, transaction);

            // Se è un paziente, aggiungo anche il repository pubblico
            if(roleName === 'Patient')
                await Repository.add('public', user, transaction);


            // Mando la mail di registrazione
            if(options?.sendMail) {
                if(password == undefined)
                    await Mail.send('registration', profile.email, { ...profile });
                else
                    await Mail.send('first-registration', profile.email, { ...profile, password });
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

    async update({ name, surname, fiscalCode, cellphone, address, email, username, picture }: { name?: string, surname?: string, fiscalCode?: string, cellphone?: string, address?: string, email?: string, username?: string, picture?: '' | File }, transaction?: Transaction) {
        // Estrapolo il profilo
        if(this.profile == undefined)
            throw new Error('Profile not loaded: remember to put "profile" in relations');
        
        if(name != undefined && name.trim().length > 0)
            this.profile.name = name;

        if(surname != undefined && surname.trim().length > 0)
            this.profile.surname = surname;

        // Codice fiscale
        if(fiscalCode != undefined) {
            if(!/^[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]$/.test(fiscalCode.trim()))
                throw new RestException('Invalid fiscal code format', 'fiscalCode', 400);

            this.profile.fiscalCode = fiscalCode;
        }

        // Cellulare
        if(cellphone != undefined && cellphone.trim().length > 0)
            this.profile.cellphone = cellphone;
        
        // Indirizzo
        if(address != undefined && address.trim().length > 0)
            this.profile.address = address;

        // Email
        if(email != undefined) {
            if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
                throw new RestException('Invalid email format', 'email', 400);

            this.profile.email = email;
        }

        // Username
        if(username != undefined && username.trim().length > 0)
            this.profile.username = username;


        // Inizializzo una transazione
        const commitAfter: boolean = (transaction == undefined);
        transaction = (transaction == undefined) ? await getTransaction() : transaction;

        // Destrutturo la transazione
        const { manager: entityManager, commit, rollback } = transaction;

        try {
            try {
                // Salvo le modifiche all'utente
                await entityManager.save(this);
                await entityManager.save(this.profile);
            } catch (exception) {
                // Se l'eccezione è relativa alla query
                if(exception instanceof QueryFailedError)
                    if(exception.message.startsWith('Duplicate entry')) {
                        let field = exception.message.substring(0, exception.message.length - 1);
                        field = field.substring(field.lastIndexOf('\'') + 1);
    
                        switch(field) {
                            case 'username':
                                // Continuo lo stack con l'eccezione
                                throw new RestException('Username already used', 'username', 400);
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
    */


    toJSON() {
        return {
            id: this.id,
            
        }
    }
}