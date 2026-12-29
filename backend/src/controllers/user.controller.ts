import { Request, Response, NextFunction } from 'express';
import { parseLanguage } from '../common/language';
import RestException from '../common/RestException';
import { File } from 'formidable';

import { FindOptionsWhere, ILike, IsNull, MoreThan, Not, QueryFailedError } from 'typeorm';
import { Booking, Device, Session, User, Password } from '../models';
import { getTransaction } from '../common/Transaction';

import { Mail } from '../channels';

import { disconnectUser, emit, refreshBookings } from '../socket-io';

import generateRandomStr from '../common/generateRandomStr';
import { getAppUrl } from '../common/appUrl';
import { createHash } from 'crypto';
import jwt from 'jsonwebtoken';
import mime from 'mime';
import path from 'path';
import fs from 'fs';

// Nel database conservo solo l'impronta dei token di recupero, che da sola non permette di cambiare la password
const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export default class UserController {

    static login = async (req: Request & { body: { email: string, password: string, newPassword?: string } }, res: Response, next: NextFunction) => {
        // Estrapolo le proprietà dal body
        const { email, password, newPassword } = req.body as {
            email?: string,
            password?: string, 
            newPassword?: string
        };

        // Valido il nome utente e password
        if(typeof email !== 'string' || email.trim().length === 0)
            return next(new RestException('Insert a username', 'username', 400));

        if(typeof password !== 'string' || password.trim().length === 0)
            return next(new RestException('Insert a password', 'password', 400));

        // Estrapolo il device token dai headers
        const uuid = Array.isArray(req.headers['uuid']) ? req.headers['uuid'][0] : req.headers['uuid'];

        // Ottengo l'utente che corrisponde all'username
        const user = await User.findOne({
            where: { email },
            relations: { passwords: true },
            order: { passwords: { createdAt: 'DESC' } }
        });

        // Se non l'ho trovato
        if(user == undefined)
            return next(new RestException('Invalid credentials', undefined, 401));

        // Controllo se la password coincide
        if(!user.passwords[0].compare(password))
            return next(new RestException('Invalid credentials', undefined, 401));



        // Inizializzo una transazione
        const transaction = await getTransaction();
        let passwordChanged: boolean = false;

        try {
            // Ottengo il dispositivo
            let device: Device | null = ((uuid == undefined) ? null : await Device.findOneBy({ uuid }));
            
            // Se il dispositivo non esiste
            if(device == undefined)
                // Genero un nuovo dispositivo
                device = await Device.generate(transaction);
            

            // Controllo se la password è scaduta
            const passwordDuration = Number.parseInt(process.env.PASSWORD_DURATION!) * 1000;
            
            if(user.passwords[0].createdAt.getTime() + passwordDuration < new Date().getTime()) {
                // Se nessuna nuova password è stata specificata
                if(newPassword == undefined)
                    // Sollevo l'eccezione
                    throw new RestException('Password expired', undefined, 400);

                // Inserisco la nuova password
                await user.changePassword(newPassword, transaction);
                passwordChanged = true;
            }


            // Creo una nuova sessione
            const session = new Session();
            session.agent = req.headers['user-agent'] || 'Unknown';
            session.ip = req.ip || 'Unknown';
            session.user = user;
            session.device = device;
            session.lastUsedAt = new Date();
 
            while(true) {
                try {
                    // Genero un codice casuale per il token della sessione
                    session.token = generateRandomStr(128);

                    // Salvo il nuovo utente
                    await transaction.manager.save(session);
                } catch (exception) {
                    // Se l'eccezione è relativa alla query
                    if(exception instanceof QueryFailedError)
                        if(exception.message.startsWith('Duplicate entry') || exception.message.startsWith('ER_DUP_ENTRY')) {
                            let field = exception.message.substring(0, exception.message.length - 1);
                            field = field.substring(field.lastIndexOf('\'') + 1);

                            if(field === 'token')
                                continue;
                        }

                    // Se arrivo fin qui, rimbalzo l'eccezione
                    throw exception;
                }

                break;
            }

            // Confermo le modifiche al database
            await transaction.commit();

            // Se la password è cambiata, le altre sessioni sono state chiuse
            if(passwordChanged)
                disconnectUser(user.id);

            // Restituisco i dati dell'utente e di login
            res.json({
                user,
                uuid: device.uuid,
                refreshToken: session.token,
                accessToken: jwt.sign({ id: session.id }, process.env.ACCESS_TOKEN_PRIVATE_KEY!, { expiresIn: '5m' })
            });
        } catch (exception) {
            // Annullo le modifiche al database
            await transaction.rollback();

            // Continuo lo stack per gestire l'eccezione
            return next(exception);
        }
    }

    static accessToken = async (req: Request, res: Response & { locals: { session: Session } }, next: NextFunction) => {
        try {
            res.json({ accessToken: jwt.sign({ id: res.locals.session.id }, process.env.ACCESS_TOKEN_PRIVATE_KEY!, { expiresIn: '5m' }) });
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            return next(exception);
        }
    }
    
    static logout = async (req: Request, res: Response & { locals: { session: Session } }, next: NextFunction) => {
        try {
            // Ottengo la sessione
            const { session } = res.locals;

            // Aggiorno la sessione
            session.logoutAt = new Date();
            await session.save();

            // Restituisco 204 No Content
            res.status(204).end();
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            return next(exception);
        }
    }


    static getList = async (req: Request & { params: { page?: string }, query: { q?: string, role?: 'Cashier' | 'Receptionist' | 'Waiter' | 'Cook' } }, res: Response & { locals: { session: Session } }, next: NextFunction) => {
        try {
            // Estrapolo la pagina
            const { page: pageStr } = req.params;
            let page: number | undefined = undefined;

            // Se la pagina è presente
            if (pageStr != undefined) {
                // Converto la pagina
                page = Number.parseInt(pageStr);

                // Controllo sia una pagina valida
                if(Number.isNaN(page) || page < 0)
                    throw new RestException('Invalid page number', undefined, 400);
            }

            // Estrapolo il ruolo
            const { role } = req.query;

            // Se è presente, lo valido
            if(role != undefined) 
                if(!['Cashier', 'Receptionist', 'Waiter', 'Cook'].includes(role))
                    throw new RestException('Invalid role', undefined, 400);
            
            // Costruisco le condizioni di ricerca
            let where: FindOptionsWhere<User> | FindOptionsWhere<User>[] = {
                id: Not(res.locals.session.userId),
                roleName: (role == undefined) ? Not('User') : role
            };

            // Estrapolo la query di ricerca
            const { q } = req.query;
        
            // Se la query è presente, la inserisco nelle condizioni di ricerca
            if(q != undefined)
                where = [
                    { ...where, name: ILike(`%${q}%`) },
                    { ...where, surname: ILike(`%${q}%`) },
                    { ...where, email: ILike(`%${q}%`) },
                ];
        
            // Ottengo gli utenti
            const users = await User.find({
                ...(page === undefined ? {} : { take: 50, skip: page * 50 }),
                where
            });

            // Restituisco gli utenti
            res.json(users);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }
    
    static get = async (req: Request & { params: { id?: string } }, res: Response & { locals: { session: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id dai parametri
            const { id: idStr } = req.params;
            let target: User | null = res.locals.session!.user;

            // Se è presente un id
            if(idStr != undefined) {
                // Lo converto in un numero
                const id = Number.parseInt(idStr);

                // Verifico sia valido
                if(id < 0 || Number.isNaN(id))
                    throw new RestException('Invalid user id', undefined, 400);

                // Se è diverso dall'utente loggato
                if(id !== res.locals.session!.user.id) {
                    // Carico l'utente richiesto
                    target = await User.findOneBy({ id });
                
                    // Verifico di averlo trovato
                    if(target == undefined)
                        throw new RestException('User not found', undefined, 404);
                }
            }

            // Restituisco l'utente
            res.json(target);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static getPicture = async (req: Request & { params: { id?: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id dai parametri
            const { id: idStr } = req.params;
            let target: User | null = res.locals.session!.user;

            // Se è presente un id
            if(idStr != undefined) {
                // Lo converto in un numero
                const id = Number.parseInt(idStr);

                // Verifico sia valido
                if(id < 0 || Number.isNaN(id))
                    throw new RestException('Invalid user id', undefined, 400);

                // Se è diverso dall'utente loggato
                if(id !== res.locals.session!.user.id) {
                    // Carico l'utente richiesto
                    target = await User.findOneBy({ id });
                
                    // Verifico di averlo trovato
                    if(target == undefined)
                        throw new RestException('User not found', undefined, 404);
                }
            }

            // Costruisco il percorso del immagine profilo
            const fullPath = path.join(process.env.PROFILE_PICTURES_FOLDER!, target.id.toString());

            // Controllo se l'immagine esiste
            if(!fs.existsSync(fullPath))
                throw new RestException('No profile picture found', undefined, 404);
            
            // Restituisco il file
            const buffer = fs.readFileSync(fullPath);
            const mimeType = mime.lookup(fullPath)
        
            res.set('Content-Type', mimeType || 'application/octet-stream');
            res.end(buffer);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }


    static registration = async (req: Request & { body: { name: string, surname: string, email: string, role: string, password: string, picture: File | '' } }, res: Response & { locals: { session: Session } }, next: NextFunction) => {
        try {
            // Estrapolo il body
            const { name, surname, email, role, password, picture } = req.body as { name: string, surname: string, email: string, role: string, password: string, picture: File | '' };

            // Se è specificato un ruolo
            if(role != undefined)
                // Se l'utente che ha effettuoato la richiesta non è un'amministratore
                if(res.locals.session?.user.roleName !== 'Administrator')
                    throw new RestException('You cannot choose the user\'s role', undefined, 400);
            
            // Solo per gli utenti creati da un'amministratore la password può essere generata
            const generatedPassword = (password == undefined && res.locals.session?.user.roleName === 'Administrator') ? generateRandomStr(12) : undefined;

            // La lingua del nuovo utente non è ancora nota: uso quella di chi lo registra
            const language = parseLanguage(req.headers['accept-language']) ?? res.locals.session?.user.language;

            // Aggiungo l'utente
            const user = await User.add({ name, surname, email, password: generatedPassword ?? password, picture, language }, { generatePassword: (generatedPassword != undefined), role });

            // Se è presente una sessione, ovvero si tratta dell'inserimento di un'utente dello staff
            if(res.locals.session != undefined) 
                // Sollevo l'evento per l'inserimento dell'utente
                emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['Administrator'] } }, 'user:add', user);
            
            // Se la password è stata scelta dall'utente
            if(generatedPassword == undefined) {
                // Mando l'email di benvenuto, senza far attendere la risposta
                Mail.send('registration', user.email, user.language, { name: user.name, email: user.email, url: getAppUrl() });

                res.json(user);
                return;
            }

            // Mando le credenziali all'utente
            const sent = await Mail.send('first-registration', user.email, user.language, { name: user.name, email: user.email, password: generatedPassword, url: getAppUrl() });

            // Se l'email non è partita, la password va consegnata dall'amministratore
            res.json({ ...user.toJSON(), ...(sent ? {} : { generatedPassword }) });
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }
    

    static update = async (req: Request & { params: { id?: string }, body: { name?: string, surname?: string, email?: string, role?: string, picture: File | '' } }, res: Response, next: NextFunction) => {
        try {
            // Estrapolo il corpo della richiesta
            const { id: idStr } = req.params;
            const { name, surname, email, role, picture } = req.body as { name?: string, surname?: string, email?: string, role?: string, picture: File | '' };

            // Estrapolo l'utente
            let target: User | null = res.locals.session!.user;

            // Se è presente un id
            if(idStr != undefined) {
                // Lo converto in un numero
                const id = Number.parseInt(idStr);

                // Verifico sia valido
                if(id < 0 || Number.isNaN(id))
                    throw new RestException('Invalid user id', undefined, 400);

                // Se è diverso dall'utente loggato
                if(res.locals.session!.user.id !== id) {
                    // Carico l'utente richiesto
                    target = await User.findOne({ where: { id } });
                
                    // Mi assicuro di averlo trovato
                    if(target == undefined)
                        throw new RestException('User not found', undefined, 404);
                }
            }

            // Se è specificato un ruolo
            if(role != undefined) {
                // Se l'utente che ha effettuoato la richiesta non è un'amministratore
                if(res.locals.session?.user.roleName !== 'Administrator')
                    throw new RestException('You cannot edit a user\'s role', undefined, 400);

                if(target!.id === res.locals.session?.user.id)
                    throw new RestException('You cannot edit yourself role', undefined, 400);
            }

            // Aggiorno l'utente
            await target!.update({ name, surname, email, picture }, { role });

            // Se l'utente fa parte dello staff
            if(target!.roleName !== 'User')
                // Sollevo l'evento per la modifica dell'utente
                emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['Administrator'] } }, 'user:edit', target);

            // Restituisco l'utente
            res.json(target);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static updatePassword = async (req: Request & { params: { id?: string }, body: { currentPassword?: string, newPassword?: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo il corpo della richiesta
            const { id: idStr } = req.params;
            const { currentPassword, newPassword }: { [key: string]: string } = req.body;

            // Estrapolo l'utente
            let target: User | null = res.locals.session!.user;

            // Se è presente un id
            if(idStr != undefined) {
                // Lo converto in un numero
                const id = Number.parseInt(idStr);

                // Verifico sia valido
                if(id < 0 || Number.isNaN(id))
                    throw new RestException('Invalid user id', undefined, 400);

                // Se è diverso dall'utente loggato
                if(res.locals.session!.user.id !== id) {
                    // Carico l'utente richiesto
                    target = await User.findOne({ relations: { passwords: true }, where: { id } });
                
                    // Mi assicuro di averlo trovato
                    if(target == undefined)
                        throw new RestException('User not found', undefined, 404);
                }
            }


            // Valido il body
            if(target.id === res.locals.session!.user.id)
                if(currentPassword == undefined)
                    throw new RestException('Insert the current password', 'currentPassword', 400);

            if(newPassword == undefined)
                throw new RestException('Insert the new password', 'newPassword', 400);

            
            // Ottengo tutte le password
            const passwords = (target.passwords != undefined) ? target.passwords : await Password.find({ where: { userId: target.id }, order: { createdAt: 'DESC' } });

            // Controllo se la password più recente coincide
            if(target.id === res.locals.session!.user.id)
                if(!passwords[0].compare(currentPassword))
                    throw new RestException('Invalid current password', 'currentPassword', 401);

            // Cambio la password
            await target.changePassword(newPassword, undefined, (target.id === res.locals.session!.user.id), res.locals.session!.id);

            // Chiudo le connessioni delle sessioni terminate
            disconnectUser(target.id, res.locals.session!.id);

            // Restituisco 204 No Content
            res.status(204).end();
        } catch(exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }


    static checkRecover = async (req: Request & { body: { token?: string } }, res: Response, next: NextFunction) => {
        try {
            // Estrapolo il token
            const { token }: { token: string } = req.body;

            // Controllo sia presente
            if(typeof token !== 'string')
                throw new RestException('No token specified', 'token', 400);

            // Cerco un'utente con un token corrispondente e non scaduto
            res.json(await User.existsBy({ recover_token: hashToken(token), recover_expiresAt: MoreThan(new Date()) }));
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static recoverPassword = async (req: Request & { body: { email?: string } }, res: Response, next: NextFunction) => {
        try {
            // Estrapolo l'email
            const { email }: { email?: string } = req.body;

            // Controllo sia presente
            if(typeof email !== 'string')
                throw new RestException('No email specified', undefined, 400);

            // Senza un provider email il link non può essere inviato
            if(!Mail.enabled)
                throw new RestException('Password recovery is not available, ask an administrator for a new password', undefined, 503);

            // Cerco l'utente che corrisponde all'email
            const user = await User.findOneBy({ email });

            // Se non esiste rispondo allo stesso modo, per non rivelare quali email sono registrate
            if(user != undefined) {
                const duration = Number.parseInt(process.env.RECOVER_DURATION || '3600');
                const token = generateRandomStr(43);

                // Salvo l'impronta del token, che sostituisce quella precedente
                await User.update({ id: user.id }, {
                    recover_token: hashToken(token),
                    recover_expiresAt: new Date(new Date().getTime() + duration * 1000)
                });

                // Mando l'email senza far attendere la risposta: la durata rivelerebbe che l'utente esiste
                Mail.send('forget-password', user.email, user.language, {
                    name: user.name,
                    url: getAppUrl('reset-password?token=' + token),
                    minutes: Math.max(1, Math.round(duration / 60)).toString()
                });
            }

            // Restituisco 204 No Content
            res.status(204).end();
        } catch (exception) {
            // Continuo lo stack con l'eccezione
            next(exception);
        }
    }
    
    static resetPassword = async (req: Request & { body: { token?: string, newPassword?: string } }, res: Response, next: NextFunction) => {
        try {
            // Estrapolo i dati dal body
            const { token, newPassword }: { token?: string, newPassword?: string } = req.body;

            // Controllo sia presente
            if(typeof token !== 'string')
                throw new RestException('No token specified', 'token', 400);

            if(newPassword == undefined)
                throw new RestException('No password specified', 'newPassword', 400);

            // Cerco l'utente che corrisponde al token
            const user = await User.findOne({ relations: { passwords: true }, where: { recover_token: hashToken(token), recover_expiresAt: MoreThan(new Date()) } });

            // Controllo di aver trovato l'utente
            if(user == undefined)
                throw new RestException('The link is no longer valid, request a new one', 'token', 400);

            // Creo una transaction
            const transaction = await getTransaction();

            try {
                // Cambio la password, eliminando anche il token
                await user.changePassword(newPassword, transaction);

                // Confermo le modifiche al database
                await transaction.commit();
            } catch (exception) {
                // Annullo le modifica al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }

            // Chiudo le connessioni delle sessioni terminate
            disconnectUser(user.id);

            // Restituisco 204 No Content
            res.status(204).end();
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }


    static delete = async (req: Request & { params: { id: string } }, res: Response & { locals: { session: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id dai parametri
            const { id: idStr } = req.params;

            // Se è presente un id
            if(idStr == undefined)
                throw new RestException('Missing user id', undefined, 400);

            // Lo converto in un numero
            const id = Number.parseInt(idStr);

            // Verifico sia valido
            if(id < 0 || Number.isNaN(id))
                throw new RestException('Invalid user id', undefined, 400);

            // Se è diverso dall'utente loggato
            if(id === res.locals.session!.user.id)
                throw new RestException('You cannot delete yourself', undefined, 400);


            // Carico l'utente richiesto
            const user = await User.findOneBy({ id });
        
            // Verifico di averlo trovato
            if(user == undefined)
                throw new RestException('User not found', undefined, 404);

            // Elimino l'utente
            await user.softRemove();

            // Libero i posti che aveva prenotato
            await Booking.update({ userId: user.id, arrivedAt: IsNull(), cancelledAt: IsNull() }, { cancelledAt: new Date() });
            refreshBookings(user.id);

            // Se l'utente fa parte dello staff
            if(user.roleName !== 'User')
                // Sollevo l'evento per la modifica dell'utente
                emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['Administrator'] } }, 'user:delete', user.id);

            // Restituisco 204 No Content
            res.status(204).end();
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }
    
}