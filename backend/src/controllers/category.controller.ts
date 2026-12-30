import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';
import { getLastPosition, saveOrder } from '../common/menuOrder';

import { emit } from '../socket-io';

import { Category, Plate, Session } from '../models';

export default class CategoryController {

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

            // Ottengo le categorie
            const categories = await Category.find({
                order: { position: 'ASC', id: 'ASC' },
                ...(page === undefined ? {} : { take: 50, skip: page * 50 })
            });

            // Restituisco le categorie
            res.json(categories);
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

            // Ottengo la categoria
            const category = await Category.findOne({
                where: { id }
            });

            // Verifico di aver trovato la categoria
            if(category == undefined)
                throw new RestException('Category not found', undefined, 404);

            // Restituisco la categoria
            res.json(category);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static insert = async (req: Request & { body: { name: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo il body
            const { name } = req.body as { name?: string };

            // Valido il body
            if(name == undefined || name.trim().length === 0)
                throw new RestException('Missing name', undefined, 400);

            // Creo la categoria
            const category = new Category();
            category.name = name;
            category.position = await getLastPosition(Category);
            await category.save();

            // Sollevo l'evento per l'inserimento di una nuova categoria
            emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['User', 'Cashier', 'Administrator'] } }, 'category:add', category);

            // Restituisco la categoria
            res.json(category);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static update = async (req: Request & { params: { id: string }, body: { name?: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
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

            // Ottengo la categoria
            const category = await Category.findOne({
                where: { id }
            });

            // Verifico di aver trovato la categoria
            if(category == undefined)
                throw new RestException('Category not found', undefined, 404);

            // Estrapolo il body
            const { name } = req.body as { name?: string };

            // Valido il body
            if(name != undefined) {
                if(name.trim().length === 0)
                    throw new RestException('Invalid name', undefined, 400);

                category.name = name;
            }

            // Salvo le modifiche
            await category.save();

            // Sollevo l'evento per l'aggiornamento della categoria
            emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['User', 'Cashier', 'Administrator'] } }, 'category:edit', category);

            // Restituisco la categoria
            res.json(category);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static updateOrder = async (req: Request, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            const ids = await saveOrder(Category, req.body.ids);

            // Sollevo l'evento per il nuovo ordine
            emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['User', 'Cashier', 'Administrator'] } }, 'category:order', ids);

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

            // Ottengo la categoria
            const category = await Category.findOne({
                where: { id }
            });

            // Verifico di aver trovato la categoria
            if(category == undefined)
                throw new RestException('Category not found', undefined, 404);

            // I piatti di una categoria eliminata sparirebbero dal menu
            if(await Plate.existsBy({ categoryId: id }))
                throw new RestException('You cannot delete a category if it has plates in it', undefined, 409);

            // Elimino la categoria
            await category.softRemove();

            // Sollevo l'evento per l'aggiornamento di una nuova categoria
            emit({ uuid: { exclude: [ res.locals.session!.deviceUuid ] }, roles: { include: ['User', 'Cashier', 'Administrator'] } }, 'category:delete', category.id);

            // Restituisco 204 No Content
            res.status(204).end();
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }
    
}