import { getAllowedOrigins } from './cors';

/**
 * Restituisce un indirizzo dell'app, da usare nei link delle email
 * @param path Il percorso della pagina, senza lo slash iniziale
 */
export function getAppUrl(path: string = ''): string {
    const base = process.env.APP_URL || getAllowedOrigins()[0] || '';

    return base.replace(/\/+$/, '') + '/' + path;
}
