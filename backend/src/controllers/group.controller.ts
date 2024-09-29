import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';

import { Session } from '../models';

export default class GroupController {

    static getList = async (req: Request & { params: { page?: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo la pagina
            const { page: pageStr } = req.params;
            let page: number | undefined = undefined;

            // Se la pagina è presente
            if(pageStr != undefined) {
                // Converto la pagina
                page = Number.parseInt(pageStr);

                // Controllo sia una pagina valida
                if(Number.isNaN(page) || page < 0)
                    throw new RestException('Invalid page', undefined, 400);
            }


        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static get = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            let id: number = Number.NaN;

            // Se la pagina è presente
            if(idStr != undefined) {
                // Converto l'id
                id = Number.parseInt(idStr);

                // Controllo sia un id valido
                if(Number.isNaN(id) || id < 1)
                    throw new RestException('Invalid id', undefined, 400);
            }


        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static insert = async (req: Request & { body: { } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {

        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static update = async (req: Request & { params: { id: string }, body: { } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            let id: number = Number.NaN;

            // Se la pagina è presente
            if(idStr != undefined) {
                // Converto l'id
                id = Number.parseInt(idStr);

                // Controllo sia un id valido
                if(Number.isNaN(id) || id < 1)
                    throw new RestException('Invalid id', undefined, 400);
            }


        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static delete = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            let id: number = Number.NaN;

            // Se la pagina è presente
            if(idStr != undefined) {
                // Converto l'id
                id = Number.parseInt(idStr);

                // Controllo sia un id valido
                if(Number.isNaN(id) || id < 1)
                    throw new RestException('Invalid id', undefined, 400);
            }

            
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }
    
}