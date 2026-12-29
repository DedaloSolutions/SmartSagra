import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';
import { getReport, MAX_REPORT_DAYS } from '../common/report';

/**
 * Converte un giorno (AAAA-MM-GG) nella sua mezzanotte, nel fuso orario del server
 */
function parseDay(value: unknown): Date {
    const match = (typeof value === 'string') ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;

    if(match == null)
        throw new RestException('Invalid days', undefined, 400);

    const [ year, month, day ] = match.slice(1).map(Number);
    const date = new Date(year, month - 1, day);

    // Rifiuto i giorni inesistenti, come il 31 febbraio
    if(date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
        throw new RestException('Invalid days', undefined, 400);

    return date;
}

export default class ReportController {

    static get = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const from = parseDay(req.query.from);
            const to = parseDay(req.query.to);

            // L'ultimo giorno è compreso
            const days = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;

            if(days < 1)
                throw new RestException('Invalid days', undefined, 400);

            if(days > MAX_REPORT_DAYS)
                throw new RestException('Choose a period of at most 92 days', undefined, 400);

            res.json(await getReport(from, days));
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

}
