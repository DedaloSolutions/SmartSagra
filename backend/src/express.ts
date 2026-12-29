import express, { Request, Response, NextFunction } from 'express';
import RestException from './common/RestException';
import bodyParser from 'body-parser';
import cors from 'cors';
import Log from './common/Log';
import { isOriginAllowed } from './common/cors';

// Inizializzo il server express
const app = express();

app.disable('x-powered-by');

// Numero di proxy davanti al server, necessario per riconoscere l'ip dei client
app.set('trust proxy', Number.parseInt(process.env.TRUST_PROXY || '0'));

app.use(bodyParser.json());
app.use(cors({
    allowedHeaders: ['Authorization', 'Content-Type', 'uuid'],
    origin: (origin, callback) => callback(null, isOriginAllowed(origin)),
    methods: ['GET', 'POST', 'PATCH', 'DELETE']
}));


// Importo tutti i router
import { User, Table, Order, Plate, Category, Group, Payment, Settings, Booking, Report, Demo } from './routes';

app.use('/user', User);

app.use('/table', Table);
app.use('/order', Order);
app.use('/plate', Plate);
app.use('/category', Category);
app.use('/group', Group);
app.use('/payment', Payment);
app.use('/settings', Settings);
app.use('/booking', Booking);
app.use('/report', Report);
app.use('/demo', Demo);

// Aggiungo l'handler in caso di eccezione
app.use(
    (exception: unknown, req: Request, res: Response, next: NextFunction) => {
        // Se l'eccezione sollevata non è una RestException
        if(!(exception instanceof RestException)) {
            // Warn
            Log.warn(`Errore durante la gestione di una richiesta HTTP all'url ${req.originalUrl}`, 'HTTP');

            // Se sono in modalità debug
            if(process.env.ENVIRONMENT === 'development') {
                // Faccio del mio meglio per trasformare l'eccezione non riconosciuta in RestException
                if(exception instanceof Error)
                    exception = new RestException(exception.message);

                // ...
            } else
                // Altrimenti inserisco un'eccezione di default
                exception = new RestException('Internal Server Error', undefined, 500);
        }

        // If necessario per la tipizzazione
        if(exception instanceof RestException)
            // Mando infine una risposta alla richiesta
            res.status(exception.status).json(exception);
    }
);

// Esporto l'istanza pronta all'uso
export default app;