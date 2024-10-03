import { NextFunction, Request, Response } from "express";
import { Session } from "../models";

export default (...roles: string[]) => {
    return (req: Request, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        // Estrapolo la sessione
        const { session } = res.locals;

        // Verifico che la sessione sia presente
        if(session == undefined) {
            res.status(404).json({ message: 'Session not found' });
            return;
        }

        // Controllo se la sessione è tra i ruoli necessari
        if(!roles.includes(session.user.roleName)) {
            res.status(401).json({ message: 'You don\'t have the rights to access this endpoint' });
            return;
        }

        // Continuo lo stack
        next();
    }
}