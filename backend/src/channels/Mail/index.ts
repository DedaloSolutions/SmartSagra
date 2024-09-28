import { Transporter, createTransport } from "nodemailer";

import fs from 'fs';
import path from 'path';
import RestException from "../../common/RestException";
import Log from "../../common/Log";

interface ConnectionInfo {
    host: string,
    port: number,
    secure: boolean,
    user: string,
    password: string
}

export default class Mail {
    protected static transporter?: Transporter;
    protected static from?: string;

    /**
     * Inizializza la connessione con il provider dell'email
     * @param info Le informazioni di connessione
     */
    static async init(info: ConnectionInfo): Promise<void> {
        // Se è già presente un transporter
        if(this.transporter !== undefined)
            // Esco dalla funzione
            return;

        // Inizializzo un nuovo transporter
        this.transporter = createTransport({
            host: info.host,
            port: info.port,
            secure: info.secure,
            auth: {
                user: info.user,
                pass: info.password
            }
        });

        // Testo la connessione
        await this.transporter.verify();

        // Imposto l'email del mittente
        this.from = info.user;

        // Log
        Log.log(`Connessione al provider email effettuata: ${info.user}`, 'Mail');
    }

    /**
     * Invia un'email
     * @param template Il nome del template da utilizzare
     * @param to L'indirizzo email del destinatario
     */
    static async send(template: 'forget-password', to: string, dict: { name: string, surname: string, token: string }): Promise<void>
    static async send(template: 'first-registration', to: string, dict: { name: string, surname: string, username: string, password: string }): Promise<void>
    static async send(template: 'registration', to: string, dict: { name: string, surname: string, username: string }): Promise<void>
    static async send(template: string, to: string, dict: { [key: string]: string } = {}): Promise<void> {
        try {
            // Se nessun transporter è stato inizializzato, sollevo un'errore
            if(this.transporter == undefined)
                throw new Error('Impossible to send the email');

            // Ottengo il percorso del template
            const templatePath = path.join('src/channels/Mail/templates', template);

            // Se la cartella del template non esiste, sollevo un'errore
            if(!fs.existsSync(templatePath))
                throw new Error('Template not found');


            // Ottengo il codice HTML
            let html = await fs.readFileSync(path.join(templatePath, 'index.html'), { encoding: 'utf-8' });

            // Ottengo il titolo della pagina html da usare come oggetto per la mail
            const subjectMatch = html.match(/<title>(.*?)<\/title>/);
            const subject = subjectMatch ? subjectMatch[1] : 'Curanova';
    

            // Trovo tutti i media utilizzati dall pagina HTML
            const imageMatches = Array.from(html.matchAll(/src="\.\/assets\/(.*?)"/g));

            // Converto le immagini in allegati
            const attachments = imageMatches.map(
                (match) => {
                    const filename = match[1];

                    return {
                        filename,
                        path: path.join(templatePath, 'assets', filename),
                        cid: filename
                    };
                }
            );

            // Modifico l'HTML e sostituisco il percorso dei media con il loro relativo CID
            for(const [ originalPath, CID ] of imageMatches)
                html = html.replace(originalPath, `src="cid:${CID}"`);


            // Modifico i placeholder
            for (const key in dict) {
                const placeholder = new RegExp(`\\$\\{${key}\\}`, 'g');
                html = html.replace(placeholder, dict[key]);
            }
            

            // Mando l'email
            await this.transporter.sendMail({ from: this.from, to, subject, html, attachments });

            // Log
            Log.log(`Email inviata all'indirizzo ${to} con template ${template}`, 'Mail');
        } catch (exception) {
            // Warn
            Log.warn(`Errore durante l'invio all'indirizzo ${to} con template ${template}`, 'Mail');

            // In caso di eccezione, se sono in modalita debug
            if(process.env.ENVIRONMENT === 'development')
                // Rimbalzo l'eccezione
                throw exception;

            // Altrimenti sollevo un'eccezione di default
            throw new RestException('Impossible to send the email');
        }
    }
}