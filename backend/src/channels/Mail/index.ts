import { Transporter, createTransport } from "nodemailer";

import fs from 'fs';
import path from 'path';
import Log from "../../common/Log";
import { Language } from "../../common/language";

interface ConnectionInfo {
    host: string,
    port: number,
    secure: boolean,
    user?: string,
    password?: string,
    from: string
}

interface Templates {
    'forget-password': { name: string, url: string, minutes: string },
    'first-registration': { name: string, email: string, password: string, url: string },
    'registration': { name: string, email: string, url: string },
    'order-summary': { name: string, id: string, plates: string, total: string, url: string },
    'booking-confirmation': { name: string, date: string, time: string, people: string, url: string },
    'booking-cancelled': { name: string, date: string, time: string, people: string, url: string }
}

const FOOTERS: { [language in Language]: string } = {
    it: 'Email inviata automaticamente da SmartSagra: non rispondere a questo indirizzo.',
    en: 'This email was sent automatically by SmartSagra: please do not reply.'
};

const TEMPLATES_PATH: string = path.join(__dirname, 'templates');

export default class Mail {
    protected static transporter?: Transporter;
    protected static from?: string;

    /**
     * Indica se è configurato un provider per l'invio delle email
     */
    static get enabled(): boolean {
        return this.transporter !== undefined;
    }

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
            // Le caselle di prova locali non richiedono l'autenticazione
            ...(info.user ? { auth: { user: info.user, pass: info.password } } : {}),
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 20000
        });

        // Imposto l'email del mittente
        this.from = info.from;

        try {
            // Testo la connessione
            await this.transporter.verify();

            // Log
            Log.log(`Connessione al provider email effettuata: ${info.host}`, 'Mail');
        } catch (exception) {
            // Il resto dell'applicazione funziona anche senza email: gli invii verranno ritentati alla prossima richiesta
            Log.warn(`Provider email ${info.host} non raggiungibile: ${(exception as Error).message}`, 'Mail');
        }
    }

    /**
     * Invia un'email
     * @param template Il nome del template da utilizzare
     * @param to L'indirizzo email del destinatario
     * @param language La lingua del destinatario
     * @param dict I valori da inserire nel template
     * @returns True se l'email è stata inviata, altrimenti false
     */
    static async send<T extends keyof Templates>(template: T, to: string, language: Language, dict: Templates[T]): Promise<boolean> {
        // Se nessun provider è configurato
        if(this.transporter == undefined)
            return false;

        try {
            // Ottengo il template e la struttura comune a tutte le email
            const layout = fs.readFileSync(path.join(TEMPLATES_PATH, 'layout.html'), { encoding: 'utf-8' });
            const source = fs.readFileSync(path.join(TEMPLATES_PATH, language, template + '.html'), { encoding: 'utf-8' });

            // Il titolo del template è l'oggetto dell'email
            const subject = source.match(/<title>(.*?)<\/title>/)?.[1] ?? 'SmartSagra';
            const body = source.replace(/<title>.*?<\/title>/, '').trim();

            // Compongo la versione HTML e quella testuale
            const html = this.fill(layout, { language, footer: FOOTERS[language], subject, content: this.fill(body, dict, this.escape) });
            const text = this.fill(this.toText(body), dict);

            // Mando l'email
            await this.transporter.sendMail({ from: { name: 'SmartSagra', address: this.from! }, to, subject, html, text });

            // Log
            Log.log(`Email inviata all'indirizzo ${to} con template ${template}`, 'Mail');
            return true;
        } catch (exception) {
            // Warn
            Log.warn(`Errore durante l'invio all'indirizzo ${to} con template ${template}: ${(exception as Error).message}`, 'Mail');
            return false;
        }
    }

    /**
     * Sostituisce i segnaposto di un testo in un solo passaggio, così i valori non vengono a loro volta interpretati
     */
    protected static fill(str: string, dict: { [key: string]: string }, transform: (value: string) => string = (value) => value): string {
        return str.replace(/\$\{(\w+)\}/g, (placeholder, key) => (dict[key] === undefined) ? placeholder : transform(dict[key]));
    }

    /**
     * Rende innocuo un valore inserito in una pagina HTML, conservando gli a capo
     */
    protected static escape(value: string): string {
        return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/\n/g, '<br>');
    }

    /**
     * Converte un template HTML in testo semplice, conservando i link
     */
    protected static toText(html: string): string {
        return html
            .replace(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g, '$2: $1')
            .replace(/<\/p>/g, '\n')
            .replace(/<[^>]+>/g, '')
            .trim();
    }
}
