import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';

import { Session, Settings } from '../models';
import { emitAll } from '../socket-io';

export default class SettingsController {

    static get = async (req: Request, res: Response, next: NextFunction) => {
        try {
            // Restituisco le impostazioni
            res.json(await Settings.load());
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static update = async (req: Request & { body: { paymentRequired?: boolean } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            const settings = await Settings.load();
            const { paymentRequired } = req.body as { paymentRequired?: boolean };

            // Pagamento prima dell'invio alla cucina
            if(paymentRequired !== undefined) {
                if(typeof paymentRequired !== 'boolean')
                    throw new RestException('Invalid value', undefined, 400);

                settings.paymentRequired = paymentRequired;
            }

            // Salvo le modifiche
            await settings.save();

            // Le impostazioni cambiano il comportamento di tutte le schermate
            emitAll('settings:edit', settings);

            // Restituisco le impostazioni
            res.json(settings);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

}
