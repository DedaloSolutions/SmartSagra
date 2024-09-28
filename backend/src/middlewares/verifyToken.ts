import { RequestHandler } from "express";
import RestException from "../common/RestException";

import { Session } from "../models";
import { IsNull, LessThan } from "typeorm";
import { getTransaction } from "../common/Transaction";

import jwt from 'jsonwebtoken';

export default (type?: 'refreshToken' | 'accessToken'): RequestHandler => {
    return async (req: { headers: { uuid?: string | string[], authorization?: string | string[] }}, res: { locals: { session?: Session }, status?: (state: number) => void, json: (response: any) => void }, next: (...args: any[]) => any) => {
        try {
            // Estrapolo il device token dai headers
            const uuid = Array.isArray(req.headers['uuid']) ? req.headers['uuid'][0] : req.headers['uuid'];
    
            // Controllo che l'uuid sia presente
            if(uuid == undefined)
                throw new RestException('Missing uuid', undefined, 400);


            // Estrapolo il refresh token dai headers
            let token = Array.isArray(req.headers['authorization']) ? req.headers['authorization'][0] : req.headers['authorization'];
    
            if(token == undefined)
                throw new RestException('Missing token', undefined, 400);
    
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
                    if(type === 'accessToken')
                        // Sollevo un'eccezione
                        throw new RestException('Invalid token', undefined, 401);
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
                relations: [ 'user', 'user.profile', 'user.asl', 'user.districts' ],
                where: {
                    ...(sessionId === null) ? {} : { id: sessionId },
                    ...(sessionToken === null) ? {} : { token: sessionToken },
                    lastUsedAt: LessThan(new Date(new Date().getTime() + sessionDuration)),
                    logoutAt: IsNull()
                }
            });

            // Controllo di aver trovato una sessione
            if(session == undefined)
                throw new RestException('Invalid token', undefined, 401);

            
            // Verifico l'autenticazione a due fattori e aggiorno la sessione
            const transaction = await getTransaction();

            try {
                // Aggiorno la sessione
                session.lastUsedAt = new Date();
                transaction.manager.save(session);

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