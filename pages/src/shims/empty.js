// Funzioni del server che nel browser non servono: lasciano passare ogni richiesta
const middleware = () => (req, res, next) => next();

export const json = middleware;
export const rateLimit = middleware;
export const ipKeyGenerator = (ip) => ip;
export const createTransport = () => { throw new Error('Le email non sono disponibili nel browser'); };
export const lookup = () => 'image/jpeg';

export default Object.assign(middleware, { json, lookup });
