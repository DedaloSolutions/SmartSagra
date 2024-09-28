import * as fs from 'fs';
import * as path from 'path';

export default class Log {
    protected static dirPath: string = process.env.LOG_PATH!;


    /**
     * Stampa un messaggio all'interno del file
     * @param type Il tipo di messaggio da scrivere
     * @param message Il messaggio da scrivere
     */
    protected static print(type: 'LOG' | 'WARNING' | 'ERROR', from: string, message: string): string {
        // Formatto il messaggio
        const formattedMessage: string = `[${Log.format({ withDate: false })}]` + `[${type}]: ` + message;

        // Scrivo sul file
        const filePath = path.join(Log.dirPath, Log.format({ withTime: false }) + '.log');
        fs.appendFileSync(filePath, formattedMessage + '\r\n');

        // Restituisco il messaggio
        return formattedMessage;
    }

    /**
     * Formatta una data
     * @param date La data da formattare
     * @param withDate Indica se inserire la data nella stringa
     * @param withTime Indica se inserire l'ora nella stringa
     * @returns La stringa rappresentante la data formattata
     */
    public static format({ date, withDate, withTime }: { date?: Date, withDate?: boolean, withTime?: boolean } = {}): string {
        // Inizializzo la data, se non è specificato
        if(date == undefined)
            date = new Date();

        // Inizializzo withDate, se non è specificato
        if(withDate == undefined)
            withDate = true;

        // Inizializzo withTime, se non è specificato
        if(withTime == undefined)
            withTime = true;


        // Genero data e tempo come stringa
        const dateStr = date.getFullYear() + '-' +
                        ((date.getMonth() < 9 ? '0' : '') + (date.getMonth() + 1)) + '-' +
                        ((date.getDate() < 10 ? '0' : '') + date.getDate());

        const timeStr = ((date.getHours() < 10 ? '0' : '') + date.getHours()) + '.' +
                        ((date.getMinutes() < 10 ? '0' : '') + date.getMinutes()) + '.' +
                        ((date.getSeconds() < 10 ? '0' : '') + date.getSeconds());


        // Unisco tutto insieme
        return (withDate ? dateStr : '') + ((withDate && withTime) ? ' ' : '') + (withTime ? timeStr : '');
    }


    /**
     * Stampa un messaggio di attenzione
     * @param message Il messaggio da stampare
     */
    public static warn(message: string, from?: string) {
        console.warn(this.print('WARNING', from || '', message));
    }

    /**
     * Stampa un messaggio di log
     * @param message Il messaggio da stampare
     */
    public static log(message: string, from?: string) {
        console.log(this.print('LOG', from || '', message));
    }

    /**
     * Stampa un messaggio di errore
     * @param message Il messaggio da stampare
     */
    public static error(message: string, from?: string) {
        console.error(this.print('ERROR', from || '', message));
    }
}