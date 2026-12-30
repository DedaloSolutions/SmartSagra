import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';
import { File } from 'formidable';

import { Category, Plate, Session } from '../models';
import { getTransaction } from '../common/Transaction';

import { emit } from '../socket-io';

import { ALLERGENS, Allergen } from '../common/allergens';
import { getLastPosition, saveOrder } from '../common/menuOrder';
import { PLACE_ID } from '../common/place';

import mime from 'mime';
import * as fs from 'fs';
import path from "path";


/**
 * Valida e imposta la descrizione e gli allergeni di un piatto, se presenti
 */
function setDetails(plate: Plate, { description, allergens }: { description?: string, allergens?: Allergen[] }): void {
    if(description != undefined) {
        if(typeof description !== 'string' || description.trim().length > 500)
            throw new RestException('Invalid description', undefined, 400);

        plate.description = description.trim();
    }

    if(allergens != undefined) {
        if(!Array.isArray(allergens) || allergens.some((allergen) => !ALLERGENS.includes(allergen)))
            throw new RestException('Invalid allergens', undefined, 400);

        // Li salvo sempre nello stesso ordine e senza ripetizioni
        plate.allergens = ALLERGENS.filter((allergen) => allergens.includes(allergen));
    }
}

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
                order: { position: 'ASC', id: 'ASC' },
                ...(page === undefined ? {} : { take: 50, skip: page * 50 }),
                relations: { category: true }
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
                relations: { category: true },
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
                plate.position = await getLastPosition(Plate, { categoryId: category.id });
                plate.allergens = [];
                setDetails(plate, req.body);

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
                relations: { category: true },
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
    
                // In una nuova categoria va in fondo
                if(category.id !== plate.categoryId)
                    plate.position = await getLastPosition(Plate, { categoryId });

                plate.category = category;
            }
    
            // Valido e aggiorno la descrizione e gli allergeni
            setDetails(plate, req.body);
    
            // Creo la transaction
            const transaction = await getTransaction();
            const { manager, commit } = transaction;
    
            try {
                // Aggiorno e salvo il piatto
                await manager.save(plate);
    
                if(picture != undefined) {
                    const picturePath = path.join(process.env.PLATE_PICTURES_FOLDER!, plate.id.toString());

                    transaction.commit = async () => {
                        // Confermo le modifiche al database
                        await commit();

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
                        }  
                    }
                }

                // Confermo le modifiche al database
                await transaction.commit();

                // Sollevo l'evento per la modifica del piatto
                emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['User', 'Cashier', 'Receptionist', 'Waiter', 'Cook', 'Administrator'] } }, 'plate:edit', plate);

                // Chi sta guardando il menu deve scaricare la nuova immagine
                if(picture != undefined)
                    emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['User', 'Administrator'] } }, 'plate:picture', plate.id);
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

    static updateSoldOut = async (req: Request & { params: { id: string }, body: { soldOut: boolean } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const id = Number.parseInt(req.params.id);

            // Controllo sia un id valido
            if(Number.isNaN(id) || id < 1)
                throw new RestException('Invalid id', undefined, 400);

            // Estrapolo e valido il body
            const { soldOut } = req.body as { soldOut: boolean };

            if(typeof soldOut !== 'boolean')
                throw new RestException('Invalid value', undefined, 400);

            // Ottengo il piatto
            const plate = await Plate.findOneBy({ id });

            if(plate == undefined)
                throw new RestException('Plate not found', undefined, 404);

            // Aggiorno il piatto
            plate.soldOut = soldOut;
            await plate.save();

            // Sollevo l'evento per la modifica del piatto
            emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['User', 'Cashier', 'Receptionist', 'Waiter', 'Cook', 'Administrator'] } }, 'plate:edit', plate);

            // Restituisco il piatto
            res.json(plate);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static updateOrder = async (req: Request, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            const { categoryId, ids: value } = req.body;

            if(!Number.isInteger(categoryId))
                throw new RestException('Invalid category id', undefined, 400);

            const ids = await saveOrder(Plate, value, { categoryId });

            // Sollevo l'evento per il nuovo ordine
            emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['User', 'Cashier', 'Receptionist', 'Waiter', 'Cook', 'Administrator'] } }, 'plate:order', ids);

            // Restituisco 204 No Content
            res.status(204).end();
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

            // Il coperto serve a contare le persone, quindi deve sempre esistere
            if(plate.id === PLACE_ID)
                throw new RestException('The cover charge cannot be deleted', undefined, 409);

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