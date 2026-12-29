// Pubblica il frontend già compilato, collegandolo al backend di prova
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../frontend/www/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

createServer((request, response) => {
    const path = normalize(decodeURIComponent(request.url.split('?')[0]));

    if(path === '/assets/config.json') {
        response.setHeader('Content-Type', TYPES['.json']);
        response.end(JSON.stringify({ serverUrl: 'http://localhost:8090' }));
        return;
    }

    // Gli indirizzi delle pagine esistono solo nell'app
    let file = join(ROOT, path);

    if(!existsSync(file) || statSync(file).isDirectory())
        file = join(ROOT, 'index.html');

    response.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
    createReadStream(file).pipe(response);
}).listen(4290, 'localhost');
