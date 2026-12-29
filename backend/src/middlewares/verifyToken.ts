import { RequestHandler } from "express";
import RestException from "../common/RestException";

import { Session, User } from "../models";
import { parseLanguage } from "../common/language";
import { IsNull, MoreThan } from "typeorm";
import { getTransaction } from "../common/Transaction";

import jwt from 'jsonwebtoken';

export default (type?: 'refreshToken' | 'accessToken', needValidToken: boolean = true): RequestHandler => {
    return async (req: { headers: { uuid?: string | string[], 'accept-language'?: string, authorization?: string | string[] }}, res: { locals: { session?: Session }, status?: (state: number) => void, json: (response: any) => void }, next: (...args: any[]) => any) => {
        try {
            // Estrapolo il device token dai headers
            const uuid = Array.isArray(req.headers['uuid']) ? req.headers['uuid'][0] : req.headers['uuid'];
    
            // Controllo che l'uuid sia presente
            if(uuid == undefined) {
                // Se è necessaria l'autenticazione, sollevo l'eccezione
                if(needValidToken)
                    throw new RestException('Missing uuid', undefined, 400);

                // Altrimenti continuo lo stack
                next();

                // Esco dalla funzione
                return;
            }

            // Estrapolo il refresh token dai headers
            let token = Array.isArray(req.headers['authorization']) ? req.headers['authorization'][0] : req.headers['authorization'];
    
            if(token == undefined) {
                // Se è necessaria l'autenticazione, sollevo l'eccezione
                if(needValidToken)
                    throw new RestException('Missing token', undefined, 400);

                // Altrimenti continuo lo stack
                next();

                // Esco dalla funzione
                return;
            }
    
            if(token.startsWith('Bearer '))
                token = token.substring('Bearer '.length);
    

            // Ottengo la sessione
            let sessionId: number | null = null;
            let sessionToken: string | null = null;

            // Se il tipo non è specificato oppure è 'accessToken'
            if(type === undefined || type === 'accessToken') {
                try {
                    // Decodifico il token
                    const payload = jwt.verify(token, process.env.ACCESS_TOKEN_PRIVATE_KEY!) as {
                        id: number,
                        exp: number,
                        iat: number
                    };

                    // Inserisco l'id
                    sessionId = payload.id;
                } catch (exception) {
                    // Se è stato specificata la natura del token
                    if(type === 'accessToken') {
                        // Se è necessaria l'autenticazione, sollevo l'eccezione
                        if(needValidToken)
                            throw new RestException('Invalid token', undefined, 401);

                        // Altrimenti continuo lo stack
                        next();

                        // Esco dalla funzione
                        return;
                    }
                }
            }

            // Se il tipo non è specificato MA non è un'access token OPPURE il tipo è refreshToken
            if((type === undefined && sessionId === null) || type === 'refreshToken')
                // Imposto il token
                sessionToken = token;

            
            // Ottengo la durata massima di una sessione
            const sessionDuration = Number.parseInt(process.env.SESSION_TIMEOUT_DURATION!) * 1000;

            // Cerco la sessione corrispondente all'access token
            const session = await Session.findOne({
                relations: { user: true },
                where: {
                    ...(sessionId === null) ? {} : { id: sessionId },
                    ...(sessionToken === null) ? {} : { token: sessionToken },
                    lastUsedAt: MoreThan(new Date(new Date().getTime() - sessionDuration)),
                    logoutAt: IsNull()
                }
            });

            // Controllo di aver trovato una sessione e che l'utente non sia stato eliminato
            if(session == undefined || session.user == undefined) {
                // Se è necessaria l'autenticazione, sollevo l'eccezione
                if(needValidToken)
                    throw new RestException('Invalid token', undefined, 401);

                // Altrimenti continuo lo stack
                next();

                // Esco dalla funzione
                return;
            }
            
            // Aggiorno la sessione
            const transaction = await getTransaction();

            try {
                // Aggiorno la sessione
                session.lastUsedAt = new Date();
                await transaction.manager.save(session);

                // Conservo la lingua dell'app, da usare nelle email
                const language = parseLanguage(req.headers['accept-language']);

                if(language != undefined && language !== session.user.language) {
                    session.user.language = language;
                    await transaction.manager.update(User, { id: session.user.id }, { language });
                }

                // Confermo le modifiche al database
                await transaction.commit();
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }
            
            
            // Inserisco la sessione tra le variabili della richiesta
            res.locals.session = session;
    
            // Continuo lo stack
            next();  
        } catch (exception) {
            if(exception instanceof RestException) {
                if(res.status)
                    res.status(exception.status);

                res.json(exception);
                return;
            }

            if(res.status)
                res.status(500);
            
            res.json({ message: 'Invalid token' });
        }
    }
}