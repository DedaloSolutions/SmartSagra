// Indirizzi usati in sviluppo e dall'app Android
const DEVELOPMENT_ORIGINS: string[] = [
    'http://localhost:4200', 'http://127.0.0.1:4200', 'http://localhost:8100',
    'http://localhost', 'https://localhost'
];

// In sviluppo l'app può essere aperta da un telefono nella stessa rete, con l'indirizzo locale del computer
const PRIVATE_NETWORK: RegExp = /^http:\/\/(10\.\d+|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+:(4200|8100)$/;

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
    if(origin == undefined || getAllowedOrigins().includes(origin))
        return true;

    return process.env.ENVIRONMENT === 'development' && !process.env.CORS_ORIGINS && PRIVATE_NETWORK.test(origin);
}
