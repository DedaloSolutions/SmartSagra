// Il backend, eseguito in un worker del browser: tutte le schede aperte usano lo stesso
import images from 'images';

import app from '../../backend/dist/src/express.js';
import io from '../../backend/dist/src/socket-io.js';
import AppDataSource, { Category, Plate, Settings } from '../../backend/dist/src/models/index.js';
import seed from '../../backend/dist/src/common/seed.js';
import { isDemo, seedDemo } from '../../backend/dist/src/demo/index.js';
import { PLACE_ID } from '../../backend/dist/src/common/place.js';
import { writeFileSync } from './shims/fs.js';
import { handle } from './shims/express.js';

const TIMEOUT = 10000;

async function download(name) {
    const response = await fetch(new URL('images/' + name, self.location.href));

    return response.arrayBuffer();
}

async function start() {
    // Le foto sono scaricate solo quando servono, per non ritardare l'apertura
    for(const name of images) {
        let content;
        writeFileSync('/images/' + name, () => content ??= download(name));
    }

    await AppDataSource.initialize();

    // Le righe che sul server sono inserite dalle migrazioni
    await Settings.insert({ id: 1, days: [] });
    const category = await Category.save(Category.create({ name: 'Coperto', position: 1 }));
    await Plate.insert({ id: PLACE_ID, name: 'Coperto', price: 0, allergens: [], position: 1, categoryId: category.id });

    await seed();

    if(isDemo())
        await seedDemo();
}

// Il database ha una sola connessione, quindi una richiesta non deve entrare nella transazione di un'altra
let queue = start();

const enqueue = (task) => {
    const result = queue.then(() => Promise.race([ task(), new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), TIMEOUT)) ]));
    queue = result.catch((exception) => console.error(exception));

    return result;
};

/**
 * Separa i campi e i file di un modulo
 */
async function parse(form) {
    const body = {};
    const files = {};

    for(const [ name, value ] of form) {
        if(typeof value === 'string') {
            body[name] = value;
            continue;
        }

        const filepath = '/uploads/' + crypto.randomUUID();
        writeFileSync(filepath, await value.arrayBuffer());
        files[name] = [ { filepath, size: value.size, mimetype: value.type } ];
    }

    return { body, files };
}

function listen(port) {
    const send = (message) => port.postMessage(message);

    port.onmessage = async ({ data: { type, id, ...data } }) => {
        if(type === 'connect') {
            enqueue(() => io.connect(id, data.auth, send)).catch(() => {});
            return;
        }

        if(type === 'disconnect') {
            io.sockets.sockets.delete(id);
            return;
        }

        try {
            const request = (data.form == undefined) ? data : { ...data, ...await parse(data.form) };
            const response = await enqueue(() => handle(app, request));
            const body = (typeof response.body === 'function') ? await response.body() : response.body;

            send({ type: 'response', id, ...response, body });
        } catch (exception) {
            send({ type: 'response', id, status: 500, headers: {}, body: JSON.stringify({ message: 'Internal server error' }) });
        }
    };
}

if('SharedWorkerGlobalScope' in self)
    self.onconnect = ({ ports }) => listen(ports[0]);
else
    listen(self);
