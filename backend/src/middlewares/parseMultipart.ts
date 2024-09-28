import { Request, Response, NextFunction } from 'express';
import { Fields, Files, IncomingForm } from 'formidable';

export default async (req: Request & { files?: Files }, res: Response, next: NextFunction) => {
    // Controllo che il content type sia conforme al multipart/form-data
    if(!req.headers["content-type"]?.startsWith('multipart/form-data')) {
        // Continuo lo stack
        next();

        // Esco dalla funzione
        return;
    }

    // Parso il contenuto della richiesta
    const form = new IncomingForm();

    form.parse(req,
        (error, fields: Fields, files: Files) => {
            // Se è presente un errore
            if(error != undefined)
                // Lo sollevo
                throw error;
            
            // Per ogni campo
            for(const values of [ fields, files ])
                for(const propertyKey in values) {
                    // Estrapolo il suo valore
                    const value = values[propertyKey];

                    // Se è presente un valore
                    if(value == undefined)
                        continue;

                    // Inserisco il valore nella richiesta
                    // Se è un'array con un solo elemento, inserisco l'elemento singolo
                    req.body[propertyKey] = (value.length === 1) ? value[0] : value;
                }

            // Continuo lo stack
            next();
        }
    );
}