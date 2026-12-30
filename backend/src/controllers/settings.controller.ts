import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';

import { Session, Settings } from '../models';
import { emitAll } from '../socket-io';
import { getShiftTimes } from '../common/bookings';

const TIME: RegExp = /^([01]\d|2[0-3]):[0-5]\d$/;

// Valori minimi e massimi delle impostazioni numeriche
const LIMITS = {
    shiftDuration: [ 15, 720 ],
    bookableQuota: [ 0, 100 ],
    holdMinutes: [ 0, 240 ]
} as const;

/**
 * Controlla che un giorno sia nel formato AAAA-MM-GG e che esista
 */
function isValidDay(day: unknown): day is string {
    if(typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day))
        return false;

    const date = new Date(day + 'T00:00:00Z');

    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
}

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

    static update = async (req: Request & { body: Partial<Settings> }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            const settings = await Settings.load();
            const { days } = req.body as Partial<Settings>;

            // Pagamento prima dell'invio alla cucina e prenotazioni
            for(const key of ['paymentRequired', 'bookingsEnabled'] as const) {
                const value: unknown = req.body[key];

                if(value === undefined)
                    continue;

                if(typeof value !== 'boolean')
                    throw new RestException('Invalid value', key, 400);

                settings[key] = value;
            }

            // Giorni della sagra
            if(days !== undefined) {
                if(!Array.isArray(days) || days.length > 366 || !days.every(isValidDay))
                    throw new RestException('Invalid days', undefined, 400);

                settings.days = Array.from(new Set(days)).sort();
            }

            // Orari
            for(const key of ['openAt', 'closeAt'] as const) {
                const value: unknown = req.body[key];

                if(value === undefined)
                    continue;

                if(typeof value !== 'string' || !TIME.test(value))
                    throw new RestException('Invalid time', undefined, 400);

                settings[key] = value;
            }

            // Durata dei turni, quota di posti prenotabili e ritardo massimo
            for(const key of ['shiftDuration', 'bookableQuota', 'holdMinutes'] as const) {
                const value: unknown = req.body[key];

                if(value === undefined)
                    continue;

                const [ min, max ] = LIMITS[key];

                if(typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max)
                    throw new RestException('Invalid value', key, 400);

                settings[key] = value;
            }

            // I turni servono solo per le prenotazioni
            if(settings.bookingsEnabled && getShiftTimes(settings).length === 0)
                throw new RestException('The shifts last longer than the opening hours', undefined, 400);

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
