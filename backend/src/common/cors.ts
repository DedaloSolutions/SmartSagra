// Indirizzi usati in sviluppo e dall'app Android
const DEVELOPMENT_ORIGINS: string[] = [
    'http://localhost:4200', 'http://127.0.0.1:4200', 'http://localhost:8100',
    'http://localhost', 'https://localhost'
];

/**
 * Restituisce gli indirizzi da cui è consentito usare il server
 */
export function getAllowedOrigins(): string[] {
    const origins = (process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter((origin) => origin.length > 0);

    if(origins.length > 0)
        return origins;

    return (process.env.ENVIRONMENT === 'development') ? DEVELOPMENT_ORIGINS : [];
}

/**
 * Controlla se una richiesta può essere accettata. Le richieste senza origine non arrivano da un browser
 */
export function isOriginAllowed(origin?: string): boolean {
    return origin == undefined || getAllowedOrigins().includes(origin);
}
