// Compatibilità con Node 25 e successivi (deve restare il primo import)
import './src/common/slowBuffer';

// Carico la configurazione
import * as fs from 'fs';

import dotenv from 'dotenv';
dotenv.config();

// Un fuso orario vuoto verrebbe interpretato come UTC
if(process.env.TZ === '')
    delete process.env.TZ;

// Importo la connessione al database
import initDatabase from "./src/common/database";

// Importo i provider
import { Mail } from './src/channels';

// Importo il server express
import express from "./src/express";

// Importo il server socket-io
import io from './src/socket-io';

// Importo la classe per i Log
import Log from './src/common/Log';

// Importo la funzione che inserisce i dati iniziali
import seed from './src/common/seed';

// Importo i dati di esempio
import { isDemo, seedDemo } from './src/demo';

// Importo gli indirizzi consentiti
import { getAllowedOrigins, isOriginAllowed } from './src/common/cors';



(async () => {
    // Valido la configurazione
    const fields = [
        'DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD',
        'ACCESS_TOKEN_PRIVATE_KEY', 'PASSWORD_DURATION', 'SESSION_TIMEOUT_DURATION',
        'PROFILE_PICTURES_FOLDER', 'PLATE_PICTURES_FOLDER', 'LOG_PATH'
    ];

    for(const key of fields)
        if(process.env[key] == undefined)
            throw new Error('Missing ' + key + ' variable configuration');

    if(process.env.ACCESS_TOKEN_PRIVATE_KEY!.length < 32)
        throw new Error('The ACCESS_TOKEN_PRIVATE_KEY variable configuration must contain at least 32 characters');

    // L'invio delle email è facoltativo, ma se è presente deve essere configurato per intero
    if(process.env.EMAIL_HOST) {
        if(!process.env.EMAIL_PORT)
            throw new Error('Missing EMAIL_PORT variable configuration');

        if(!process.env.EMAIL_FROM && !process.env.EMAIL_USER)
            throw new Error('Missing EMAIL_FROM variable configuration');

        if(!process.env.APP_URL && getAllowedOrigins().length === 0)
            throw new Error('Missing APP_URL variable configuration, needed by the links in the emails');
    }

    for(const key of ['DB_PORT', 'EMAIL_PORT', 'RECOVER_DURATION', 'PASSWORD_DURATION', 'SESSION_TIMEOUT_DURATION']) {
        const valueStr: string | undefined = process.env[key];

        // Le variabili facoltative possono essere vuote
        if(valueStr == undefined || (valueStr === '' && !fields.includes(key)))
            continue;

        const value = Number.parseInt(valueStr);

        if(value < 0 || Number.isNaN(value))
            throw new Error('The ' + key + ' variable configuration is below 0 or isn\'t a number');
    }

    for(const key of ['PROFILE_PICTURES_FOLDER', 'PLATE_PICTURES_FOLDER', 'LOG_PATH']) {
        const path: string = process.env[key]!;

        // Se non esiste
        if(!fs.existsSync(path))
            throw new Error('The ' + key + ' variable configuration doesn\'t exist');

        // Ottengo le informazioni riguardo il percorso
        const stats = fs.statSync(path);

        // Controllo sia una cartella
        if(!stats.isDirectory())
            throw new Error('The ' + key + ' variable configuration is not a directory');
    }

    if(process.env.ENVIRONMENT !== undefined) {
        const environments: string[] = ['production', 'development'];

        if(!environments.includes(process.env.ENVIRONMENT))
            throw new Error('The ENVIRONMENT variable configuration must be one of the following: ' + environments.join(', '));
    } else
        // Inserisco di default l'ambiente di produzione
        process.env.ENVIRONMENT = 'production';

    if(getAllowedOrigins().length === 0)
        Log.warn('Nessun indirizzo consentito: imposta CORS_ORIGINS per usare l\'app da un browser', 'HTTP');


    
    // Inizializzo la connessione al database
    await initDatabase();

    // Inserisco i ruoli e il primo amministratore, se mancanti
    await seed();

    // Nella demo inserisco i dati di esempio
    if(isDemo())
        await seedDemo();


    // Inizializzo il collegamento al provider email, se configurato
    if(process.env.EMAIL_HOST)
        await Mail.init({
            host: process.env.EMAIL_HOST,
            port: Number.parseInt(process.env.EMAIL_PORT!),
            secure: process.env.EMAIL_SECURE === 'true',
            user: process.env.EMAIL_USER,
            password: process.env.EMAIL_PASSWORD,
            from: process.env.EMAIL_FROM || process.env.EMAIL_USER!
        });
    else
        Log.warn('Nessun provider email configurato: le email non verranno inviate', 'Mail');


    // Ottengo la porta su cui avviare il server
    let PORT = Number.parseInt(process.env.PORT || 'NaN');

    if(PORT < 0 || Number.isNaN(PORT))
        PORT = 80;

    // Avvio le API express
    const httpServer = express.listen(PORT,
        () => {
            Log.log(`Server HTTP avviato`, 'HTTP');
        }
    );
    
    // Avvio il server websocket
    io.listen(httpServer, {
        cors: {
            origin: (origin, callback) => callback(null, isOriginAllowed(origin))
        },
        // Il controllo CORS dei browser non si applica ai websocket, quindi verifico l'origine
        allowRequest: (req, callback) => callback(null, isOriginAllowed(req.headers.origin))
    });

    Log.log(`Server WS avviato`, 'WS');
})();