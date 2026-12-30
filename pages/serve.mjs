// Pubblica la demo in locale come fa GitHub Pages: in una sottocartella, e con 404.html agli indirizzi sconosciuti
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = '/SmartSagra/';
const PORT = Number(process.env.PORT || 8300);
const www = fileURLToPath(new URL('www', import.meta.url));

const TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2'
};

createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');

    if(!pathname.startsWith(BASE)) {
        res.writeHead(pathname === '/' ? 302 : 404, { Location: BASE }).end();
        return;
    }

    let path = join(www, normalize(decodeURIComponent(pathname.substring(BASE.length))) || 'index.html');
    let status = 200;

    if(path.endsWith('/') || path === www)
        path = join(www, 'index.html');

    if(!statSync(path, { throwIfNoEntry: false })?.isFile()) {
        path = join(www, '404.html');
        status = 404;
    }

    res.writeHead(status, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' });
    createReadStream(path).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}${BASE}`));
