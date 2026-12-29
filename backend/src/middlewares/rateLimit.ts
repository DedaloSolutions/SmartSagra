import { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

const common = {
    windowMs: 15 * 60 * 1000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many attempts, retry later' }
};

// Tentativi falliti sullo stesso account: durante una sagra tutto lo staff può condividere lo stesso ip
export const loginAccountLimit = rateLimit({
    ...common,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req: Request) => ipKeyGenerator(req.ip || '') + '|' + String(req.body?.email || '').trim().toLowerCase()
});

// Tentativi falliti dallo stesso ip, su qualunque account
export const loginIpLimit = rateLimit({ ...common, limit: 100, skipSuccessfulRequests: true });

// Richieste di recupero della password
export const recoverLimit = rateLimit({ ...common, limit: 20 });
