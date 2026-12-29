import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';
import { File } from 'formidable';

import { Category, Plate, Session } from '../models';
import { getTransaction } from '../common/Transaction';

import { emit } from '../socket-io';

import mime from 'mime';
import * as fs from 'fs';
import path from "path";


export default class PlateController {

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

            // Ottengo i piatti
            const plates = await Plate.find({
                ...(page === undefined ? {} : { take: 50, skip: page * 50 }),
                relations: ['category']
            });

            // Restituisco i piatti
            res.json(plates);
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

            // Ottengo il piatto
            const plate = await Plate.findOne({
                relations: ['category'],
                where: { id }
            });

            // Verifico di aver trovato il piatto
            if(plate == undefined)
                throw new RestException('Plate not found', undefined, 404);

            // Restituisco il piatto
            res.json(plate);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static getPicture = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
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

            // Ottengo il piatto
            const plate = await Plate.findOne({ where: { id } });

            // Verifico di aver trovato il piatto
            if(plate == undefined)
                throw new RestException('Plate not found', undefined, 404);


            // Costruisco il percorso dell'immagine
            const fullPath = path.join(process.env.PLATE_PICTURES_FOLDER!, plate.id.toString());

            // Controllo se l'immagine esiste
            if(!fs.existsSync(fullPath))
                throw new RestException('No picture found', undefined, 404);
            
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

    static insert = async (req: Request & { body: { name: string, price: number, picture?: File | '', categoryId: number } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo il body
            const { name, price: priceStr, picture, categoryId } = req.body as { name: string, price: string, picture?: File | '', categoryId: number };

            // Valido il body
            // Nome
            if(name == undefined || name.trim().length === 0)
                throw new RestException('Missing name', undefined, 400);

            // Prezzo
            if(priceStr == undefined)
                throw new RestException('Missing price', undefined, 400);

            const price = Number.parseFloat(priceStr);

            if(Number.isNaN(price) || price < 0)
                throw new RestException('Invalid price', undefined, 400);

            // Categoria
            if(categoryId == undefined)
                throw new RestException('Missing category id', undefined, 400);

            if(Number.isNaN(categoryId) || categoryId < 0)
                throw new RestException('Invalid category id');

            const category = await Category.findOneBy({ id: categoryId });

            if(category == undefined)
                throw new RestException('Category not found', undefined, 404);


            // Creo la transaction
            const transaction = await getTransaction();
            const { manager, commit, rollback } = transaction;

            try {
                // Creo e salvo il piatto
                const plate = new Plate();
                plate.name = name;
                plate.price = price;
                plate.category = category;

                await manager.save(plate);

                // Se è presente l'immagine
                if(picture != undefined && picture != '') {
                    // Costruisco il percorso del immagine profilo
                    const fullPath = path.join(process.env.PLATE_PICTURES_FOLDER!, plate.id.toString());
    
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
                await transaction.commit();

                // Sollevo l'evento per l'aggiunta del piatto
                emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['User', 'Cashier', 'Receptionist', 'Waiter', 'Cook', 'Administrator'] } }, 'plate:add', plate);

                // Restituisco il piatto
                res.json(plate);
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();

                // Rimbalzo l'eccezione
                throw exception;
            }
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static update = async (req: Request & { params: { id: string }, body: { name?: string, price?: number, picture?: File | '', categoryId?: number } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const { id: idStr } = req.params;
            let id: number = Number.NaN;
    
            // Se l'id è presente
            if(idStr != undefined) {
                // Converto l'id
                id = Number.parseInt(idStr);
    
                // Controllo sia un id valido
                if(Number.isNaN(id) || id < 1)
                    throw new RestException('Invalid id', undefined, 400);
            }
    
            // Ottengo il piatto esistente
            const plate = await Plate.findOne({
                relations: ['category'],
                where: { id }
            });
    
            // Verifico di aver trovato il piatto
            if(plate == undefined)
                throw new RestException('Plate not found', undefined, 404);
    
            // Estrapolo il body
            const { name, price: priceStr, picture, categoryId: categoryIdStr } = req.body as { name?: string, price?: string, picture?: File | '', categoryId?: string };
    
            // Valido e aggiorno il nome
            if(name != undefined) {
                if(name.trim().length === 0)
                    throw new RestException('Invalid name', undefined, 400);
                
                plate.name = name;
            }
    
            // Valido e aggiorno il prezzo
            if(priceStr != undefined) {
                const price = Number.parseFloat(priceStr);

                if(Number.isNaN(price) || price < 0)
                    throw new RestException('Invalid price', undefined, 400);

                plate.price = price;
            }
    
            // Valido e aggiorno la categoria
            if(categoryIdStr != undefined) {
                const categoryId = Number.parseInt(categoryIdStr);

                if(Number.isNaN(categoryId) || categoryId < 1)
                    throw new RestException('Invalid category id', undefined, 400);
    
                const category = await Category.findOneBy({ id: categoryId });

                if(category == undefined)
                    throw new RestException('Category not found', undefined, 404);
    
                plate.category = category;
            }
    
            // Creo la transaction
            const transaction = await getTransaction();
            const { manager, commit, rollback } = transaction;
    
            try {
                // Aggiorno e salvo il piatto
                await manager.save(plate);
    
                if(picture != undefined) {
                    const picturePath = path.join(process.env.PLATE_PICTURES_FOLDER!, plate.id.toString());

                    transaction.commit = async () => {
                        // Se picture è una stringa vuota, elimino l'immagine esistente
                        if(picture === '') {
                            if(fs.existsSync(picturePath))
                                fs.unlinkSync(picturePath);
                        } else {
                            // Se è presente l'immagine precedente
                            if(fs.existsSync(picturePath))
                                // Elimino l'immagine
                                fs.unlinkSync(picturePath);
                            
                            // Sposta la nuova immagine caricata
                            fs.renameSync(picture.filepath, picturePath);

                            // Modifico la funzione di rollback per eliminare anche il nuovo file
                            transaction.rollback = async () => {
                                if(fs.existsSync(picturePath)) 
                                    fs.unlinkSync(picturePath);
                                
                                await rollback();
                            };
                        }  
                    }
                }

                // Confermo le modifiche al database
                await transaction.commit();

                // Sollevo l'evento per la modifica del piatto
                emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['User', 'Cashier', 'Receptionist', 'Waiter', 'Cook', 'Administrator'] } }, 'plate:edit', plate);
            } catch (exception) {
                // Annullo le modifiche al database
                await transaction.rollback();
                throw exception;
            }
    
            // Restituisco il piatto aggiornato
            res.json(plate);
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

            // Ottengo il piatto
            const plate = await Plate.findOne({
                where: { id }
            });

            // Verifico di aver trovato il piatto
            if(plate == undefined)
                throw new RestException('Plate not found', undefined, 404);

            // Elimino il piatto
            await plate.softRemove();

            // Sollevo l'evento per l'eliminazione del piatto
            emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ], }, roles: { include: ['User', 'Cashier', 'Receptionist', 'Waiter', 'Cook', 'Administrator'] } }, 'plate:delete', plate.id);

            // Termino la richiesta con 204 No Content
            res.status(204).end();
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }
    
}