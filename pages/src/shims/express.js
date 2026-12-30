/**
 * La parte di Express usata dal backend
 */
class Layer {
    constructor(method, path, handlers) {
        const names = [];
        const pattern = path.replace(/\/$/, '').replace(/:(\w+)/g, (_, name) => { names.push(name); return '([^/]+)'; });

        // Senza metodo il percorso è solo l'inizio dell'indirizzo
        this.regexp = new RegExp(`^${pattern}${(method == undefined) ? '(?=/|$)' : '/?$'}`, 'i');
        this.method = method;
        this.names = names;
        this.handlers = handlers;
    }
}

export function Router() {
    const layers = [];

    const router = (req, res, done) => {
        const { path, params } = req;
        const steps = [];

        for(const { method, regexp, names, handlers } of layers) {
            const match = regexp.exec(path);

            if(match == undefined || (method != undefined && method !== req.method))
                continue;

            for(const handler of handlers)
                steps.push({
                    handler,
                    path: (method == undefined) ? (path.substring(match[0].length) || '/') : path,
                    params: Object.fromEntries(names.map((name, i) => [ name, decodeURIComponent(match[i + 1]) ]))
                });
        }

        const next = (error) => {
            const step = steps.shift();

            if(step == undefined) {
                Object.assign(req, { path, params });
                done(error);
                return;
            }

            // Solo chi accetta quattro parametri gestisce gli errori
            if((step.handler.length === 4) !== (error != undefined)) {
                next(error);
                return;
            }

            Object.assign(req, { path: step.path, params: step.params });

            try {
                if(error != undefined)
                    step.handler(error, req, res, next);
                else
                    step.handler(req, res, next);
            } catch (exception) {
                next(exception);
            }
        };

        next();
    };

    for(const method of [ 'GET', 'POST', 'PATCH', 'DELETE' ])
        router[method.toLowerCase()] = (path, ...handlers) => { layers.push(new Layer(method, path, handlers)); };

    router.use = (...args) => {
        const path = (typeof args[0] === 'string') ? args.shift() : '';
        layers.push(new Layer(undefined, path, args));
    };

    return router;
}

export default function express() {
    return Object.assign(Router(), { disable: () => {}, set: () => {} });
}

/**
 * Esegue una richiesta, come se fosse arrivata dalla rete
 */
export const handle = (app, { method, url, headers, body, files }) => new Promise((resolve) => {
    const { pathname, searchParams } = new URL(url, 'http://localhost');
    const query = {};

    for(const key of new Set(searchParams.keys()))
        query[key.replace('[]', '')] = key.endsWith('[]') ? searchParams.getAll(key) : searchParams.get(key);

    const req = { method, path: pathname, originalUrl: url, headers, query, params: {}, body: body ?? {}, files, ip: '127.0.0.1' };

    const res = {
        locals: {},
        statusCode: 200,
        headers: {},
        status(status) { this.statusCode = status; return this; },
        set(name, value) { this.headers[name] = value; return this; },
        json(value) { this.set('Content-Type', 'application/json').end(JSON.stringify(value)); },
        end(content) { resolve({ status: this.statusCode, headers: this.headers, body: content }); }
    };

    app(req, res, () => res.status(404).json({ message: 'Not found' }));
});
