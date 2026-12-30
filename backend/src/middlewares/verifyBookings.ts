import { NextFunction, Request, Response } from "express";
import { Settings } from "../models";
import RestException from "../common/RestException";

/**
 * Rifiuta la richiesta se la sagra non accetta prenotazioni
 */
export default async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { bookingsEnabled } = await Settings.load();

        if(!bookingsEnabled)
            throw new RestException('Bookings are not accepted', undefined, 409);

        // Continuo lo stack
        next();
    } catch (exception) {
        // Continuo lo stack per gestire l'eccezione
        next(exception);
    }
}
