import { FindOptionsWhere } from 'typeorm';
import { Category, Plate } from '../models';
import RestException from './RestException';
import { getTransaction } from './Transaction';

type Model = typeof Category | typeof Plate;

/**
 * Ottiene la posizione in fondo al menu, o a una sua categoria
 */
export async function getLastPosition(model: Model, where: FindOptionsWhere<Plate> = {}): Promise<number> {
    return (await (model as typeof Plate).maximum('position', where) ?? 0) + 1;
}

/**
 * Salva l'ordine scelto. L'elenco deve essere completo, altrimenti qualcun altro ha cambiato il menu nel frattempo
 */
export async function saveOrder(model: Model, ids: unknown, where: FindOptionsWhere<Plate> = {}): Promise<number[]> {
    if(!Array.isArray(ids) || ids.some((id) => !Number.isInteger(id)) || new Set(ids).size !== ids.length)
        throw new RestException('Invalid id', undefined, 400);

    const { manager, commit, rollback } = await getTransaction();

    try {
        const items = await manager.find(model as typeof Plate, { where, lock: { mode: 'pessimistic_write' } });

        if(items.length !== ids.length || items.some(({ id }) => !ids.includes(id)))
            throw new RestException('The menu has changed in the meantime, try again', undefined, 409);

        for(const [ i, id ] of ids.entries())
            await manager.update(model as typeof Plate, { id }, { position: i + 1 });

        await commit();
    } catch (exception) {
        await rollback();
        throw exception;
    }

    return ids;
}
