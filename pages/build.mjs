import { cpSync, copyFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const resolve = (path) => fileURLToPath(new URL(path, import.meta.url));

const images = resolve('../backend/src/demo/images');
const www = resolve('www');

const SHIMS = {
    express: 'express', 'socket.io': 'socket.io', typeorm: 'typeorm', fs: 'fs', path: 'path', crypto: 'crypto',
    formidable: 'formidable', jsonwebtoken: 'jsonwebtoken', bcryptjs: 'bcryptjs',
    'body-parser': 'empty', cors: 'empty', 'express-rate-limit': 'empty', nodemailer: 'empty', mime: 'empty'
};

// I moduli di Node usati dal backend sono sostituiti da quelli adatti al browser
const shims = {
    name: 'shims',
    setup({ onResolve, onLoad }) {
        onResolve({ filter: new RegExp(`^(${Object.keys(SHIMS).join('|').replaceAll('.', '\\.')})$`) }, ({ path, importer }) =>
            // Le dipendenze non passano dalle sostituzioni
            importer.includes('/node_modules/') ? undefined : { path: resolve(`src/shims/${SHIMS[path]}.js`) });

        // Il sostituto di TypeORM usa la copia del backend
        onResolve({ filter: /^typeorm\/browser$/ }, () => ({ path: resolve('../backend/node_modules/typeorm/browser/index.js') }));

        onResolve({ filter: /^images$/ }, () => ({ path: 'images', namespace: 'images' }));
        onLoad({ filter: /.*/, namespace: 'images' }, () => ({ contents: JSON.stringify(readdirSync(images).filter((name) => name.endsWith('.jpg'))), loader: 'json' }));
    }
};

const environment = {
    ENVIRONMENT: 'production', DEMO: 'true', TZ: '',
    ACCESS_TOKEN_PRIVATE_KEY: 'demo', SESSION_TIMEOUT_DURATION: '604800', PASSWORD_DURATION: '31536000',
    PROFILE_PICTURES_FOLDER: '/profiles', PLATE_PICTURES_FOLDER: '/plates', LOG_PATH: '/logs'
};

await build({
    entryPoints: [ resolve('src/server.js') ],
    outfile: www + '/server/server.js',
    bundle: true,
    minify: true,
    // I nomi delle classi sono anche quelli delle tabelle
    keepNames: true,
    platform: 'browser',
    target: 'es2022',
    legalComments: 'linked',
    define: { __dirname: '"/"' },
    banner: { js: `self.process = { env: ${JSON.stringify(environment)} }; self.global = self;` },
    plugins: [ shims ],
    logLevel: 'info'
});

cpSync(images, www + '/server/images', { recursive: true });
copyFileSync(resolve('node_modules/sql.js/dist/sql-wasm-browser.wasm'), www + '/server/sql-wasm.wasm');

// GitHub Pages risponde con questa pagina agli indirizzi interni dell'app
copyFileSync(www + '/index.html', www + '/404.html');
