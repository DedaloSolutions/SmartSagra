export type Language = 'it' | 'en';

export const DEFAULT_LANGUAGE: Language = 'it';

/**
 * Legge la lingua scelta nell'app, che la manda in ogni richiesta. Se manca o non è disponibile restituisce undefined
 */
export function parseLanguage(header: unknown): Language | undefined {
    const code = (typeof header === 'string') ? header.trim().slice(0, 2).toLowerCase() : undefined;

    return (code === 'it' || code === 'en') ? code : undefined;
}

export function formatPrice(value: number, language: Language): string {
    return (language === 'it') ? value.toFixed(2).replace('.', ',') + ' €' : '€' + value.toFixed(2);
}

export function formatDate(date: Date, language: Language, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat((language === 'it') ? 'it-IT' : 'en-GB', options).format(date);
}
