import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';

import { Session, Table } from '../models';

export default class TableController {

    static getList = async (req: Request & { params: { page?: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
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

            // Ottengo i tavoli
            const tables = await Table.find({
                ...(page === undefined ? {} : { take: 50, skip: page * 50 })
            });

            // Restituisco i tavoli
            res.json(tables);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static get = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            const id = Number.parseInt(idStr);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Ottengo il tavolo
            const table = await Table.findOne({ where: { id } });

            // Verifico di aver trovato il tavolo
            if (!table)
                throw new RestException('Table not found', undefined, 404);

            // Restituisco il tavolo
            res.json(table);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static insert = async (req: Request & { body: { name: string, seats: number, rotated: boolean, position: { x: number, y: number }, size: { width: number, height: number } } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo i parametri dal body
            const { name, seats, rotated, position, size } = req.body;
    
            // Valido i parametri
    
            // Nome
            if(name == undefined || name.trim().length === 0)
                throw new RestException('Invalid name', undefined, 400);
    
            // Numero di posti
            if(!Number.isInteger(seats) || seats <= 0)
                throw new RestException('Invalid number of seats', undefined, 400);
    
            // Rotazione
            if(typeof rotated !== 'boolean')
                throw new RestException('Invalid rotated', undefined, 400);
    
            // Posizione
            if(position == undefined || typeof position.x !== 'number' || typeof position.y !== 'number')
                throw new RestException('Invalid position', undefined, 400);

            if((Number.isNaN(position.x) || position.x < 0) || (Number.isNaN(position.y) || position.y < 0))
                throw new RestException('Invalid position', undefined, 400);
    
            // Dimensioni
            if(size == undefined || typeof size.width !== 'number' || typeof size.height !== 'number')
                throw new RestException('Invalid size', undefined, 400);

            if((Number.isNaN(size.width) || size.width <= 0) || (Number.isNaN(size.height) || size.height <= 0))
                throw new RestException('Invalid size', undefined, 400);
    
            // Creo una nuova istanza di Table
            const table = new Table();
            table.name = name;
            table.seats = seats;
            table.rotated = rotated;
    
            // Posizione
            table.positionX = position.x;
            table.positionY = position.y;
    
            // Dimensioni
            table.width = size.width;
            table.height = size.height;
    
            // Salvo il tavolo
            await table.save();
    
            // Restituisco il tavolo
            res.json(table);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static update = async (req: Request & { params: { id: string }, body: { name?: string, seats?: number, rotated?: boolean, position: { x: number, y: number }, size: { width: number, height: number } } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            const id = Number.parseInt(idStr);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Ottengo il tavolo
            const table = await Table.findOne({ where: { id } });

            // Verifico di aver trovato il tavolo
            if(table == undefined)
                throw new RestException('Table not found', undefined, 404);

            // Aggiorno i campi del tavolo con validazione
            const { name, seats, rotated, position, size } = req.body as { name?: string, seats?: number, rotated?: boolean, position: { x: number, y: number }, size: { width: number, height: number } };

            if(name !== undefined) {
                if(name.trim().length === 0)
                    throw new RestException('Invalid name', undefined, 400);

                table.name = name;
            }

            if(seats !== undefined) {
                if(!Number.isInteger(seats) || seats <= 0)
                    throw new RestException('Invalid number of seats', undefined, 400);

                table.seats = seats;
            }

            if(rotated !== undefined) {
                if(typeof rotated !== 'boolean')
                    throw new RestException('Invalid rotated value', undefined, 400);

                table.rotated = rotated;
            }

            // Posizione
            if(position != undefined) {
                if(typeof position.x !== 'number' || typeof position.y !== 'number')
                    throw new RestException('Invalid position', undefined, 400);
    
                if((Number.isNaN(position.x) || position.x < 0) || (Number.isNaN(position.y) || position.y < 0))
                    throw new RestException('Invalid position', undefined, 400);
        
                table.positionX = position.x;
                table.positionY = position.y;
            }
           
            // Dimensioni
            if(size != undefined) {
                if(typeof size.width !== 'number' || typeof size.height !== 'number')
                    throw new RestException('Invalid size', undefined, 400);

                if((Number.isNaN(size.width) || size.width <= 0) || (Number.isNaN(size.height) || size.height <= 0))
                    throw new RestException('Invalid size', undefined, 400);

                table.width = size.width;
                table.height = size.height;
            }

            // Salvo le modifiche
            await table.save();

            // Restituisco il tavolo
            res.json(table);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static delete = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            const id = Number.parseInt(idStr);

            // Controllo sia un id valido
            if (Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Ottengo il tavolo
            const table = await Table.findOne({ where: { id } });

            // Verifico di aver trovato il tavolo
            if(table == undefined)
                throw new RestException('Table not found', undefined, 404);

            // Elimino il tavolo
            await table.softRemove();

            // Termino la richiesta con 204 No Content
            res.status(204).end();
        } catch (exception) {
            next(exception);
        }
    }
    
}