// Ricrea il database di prova e avvia il backend già compilato
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const database = process.env.TEST_DB_NAME || 'smartsagra_test';

// Il database viene eliminato a ogni avvio: evito di cancellarne uno vero per errore
if(!/^\w+_test$/.test(database))
    throw new Error('Il nome del database di prova deve terminare con _test');

const host = process.env.TEST_DB_HOST || '127.0.0.1';
const user = process.env.TEST_DB_USER || 'root';
const password = process.env.TEST_DB_PASSWORD || '';

const connection = await mysql.createConnection({ host, user, password });
await connection.query(`DROP DATABASE IF EXISTS \`${database}\``);
await connection.query(`CREATE DATABASE \`${database}\``);
await connection.end();

const data = fileURLToPath(new URL('../.data/', import.meta.url));
rmSync(data, { recursive: true, force: true });

for(const folder of [ 'pictures', 'plates', 'logs' ])
    mkdirSync(data + folder, { recursive: true });

const server = spawn('node', [ 'index.js' ], {
    cwd: fileURLToPath(new URL('../../backend/dist/', import.meta.url)),
    stdio: 'inherit',
    env: {
        ...process.env,
        ENVIRONMENT: 'development',
        PORT: '8090',
        ACCESS_TOKEN_PRIVATE_KEY: 'chiave-usata-soltanto-nelle-prove-automatiche',
        CORS_ORIGINS: 'http://localhost:4290',
        DB_HOST: host, DB_USER: user, DB_PASSWORD: password, DB_NAME: database,
        ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'SagraProva1!',
        // Nessuna email deve partire dalle prove
        EMAIL_HOST: '', EMAIL_PORT: '', EMAIL_USER: '', EMAIL_PASSWORD: '',
        PROFILE_PICTURES_FOLDER: data + 'pictures', PLATE_PICTURES_FOLDER: data + 'plates', LOG_PATH: data + 'logs',
        SESSION_TIMEOUT_DURATION: '3600', PASSWORD_DURATION: '7776000'
    }
});

for(const signal of [ 'SIGTERM', 'SIGINT' ])
    process.on(signal, () => server.kill());

server.on('exit', (code) => process.exit(code ?? 0));
