import { spawn } from 'child_process';
import { once } from 'events';
import { mkdtempSync, rmSync } from 'fs';
import { createServer } from 'net';
import { tmpdir } from 'os';
import path from 'path';
import mysql from 'mysql2/promise';

export const PASSWORD: string = 'SagraProva1!';

export type Role = 'User' | 'Cashier' | 'Receptionist' | 'Waiter' | 'Cook' | 'Administrator';

export interface Session {
    id: number,
    email: string,
    refreshToken: string,
    headers: { [name: string]: string }
}

export interface Response<T = any> {
    status: number,
    body: T
}

async function getFreePort(): Promise<number> {
    const server = createServer().listen(0, '127.0.0.1');
    await once(server, 'listening');

    const { port } = server.address() as { port: number };
    server.close();

    return port;
}

/**
 * Backend compilato, avviato su una porta e un database propri: così ogni file di test è indipendente dagli altri
 */
export class TestServer {
    private count: number = 0;

    private constructor(private url: string, public db: mysql.Connection, public admin: Session, public stop: () => Promise<void>) { }

    /**
     * @param name Il nome del database, diverso per ogni file di test
     */
    static async start(name: string, env: { [key: string]: string } = {}, adminPassword: string = PASSWORD): Promise<TestServer> {
        const connection = {
            host: process.env.TEST_DB_HOST || '127.0.0.1',
            user: process.env.TEST_DB_USER || 'root',
            password: process.env.TEST_DB_PASSWORD || ''
        };
        // Il suffisso evita di eliminare un database vero
        const database = `smartsagra_${name}_test`;

        const db = await mysql.createConnection({ ...connection, multipleStatements: true });
        await db.query(`DROP DATABASE IF EXISTS \`${database}\`; CREATE DATABASE \`${database}\`; USE \`${database}\``);

        const folder = mkdtempSync(path.join(tmpdir(), 'smartsagra-'));
        const port = await getFreePort();

        const child = spawn(process.execPath, [ 'index.js' ], {
            cwd: path.join(__dirname, '..', '..', 'dist'),
            env: {
                PATH: process.env.PATH, TZ: process.env.TZ,
                ENVIRONMENT: 'development', PORT: port.toString(), CORS_ORIGINS: 'http://localhost',
                ACCESS_TOKEN_PRIVATE_KEY: 'chiave-usata-soltanto-nelle-prove-automatiche',
                DB_HOST: connection.host, DB_USER: connection.user, DB_PASSWORD: connection.password, DB_NAME: database,
                ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: PASSWORD,
                EMAIL_HOST: '',
                PROFILE_PICTURES_FOLDER: folder, PLATE_PICTURES_FOLDER: folder, LOG_PATH: folder,
                SESSION_TIMEOUT_DURATION: '3600', PASSWORD_DURATION: '7776000',
                ...env
            }
        });

        const stop = async () => {
            if(child.exitCode == null) {
                child.kill();
                await once(child, 'exit');
            }

            await db.query(`DROP DATABASE IF EXISTS \`${database}\``);
            await db.end();
            rmSync(folder, { recursive: true, force: true });
        };

        // Aspetto che il server sia pronto
        let output = '';

        try {
            await new Promise<void>((resolve, reject) => {
                const onData = (data: Buffer) => {
                    output += data;

                    if(output.includes('Server HTTP avviato'))
                        resolve();
                };

                child.stdout.on('data', onData);
                child.stderr.on('data', onData);
                child.on('exit', () => reject(new Error('Il server non è partito:\n' + output)));
                setTimeout(() => reject(new Error('Il server non ha risposto in tempo:\n' + output)), 30000).unref();
            });

            const server = new TestServer(`http://127.0.0.1:${port}/`, db, undefined!, stop);
            server.admin = await server.login('admin@example.com', adminPassword);

            return server;
        } catch (exception) {
            await stop();
            throw exception;
        }
    }

    async request<T = any>(session: Session | undefined, method: string, url: string, body?: object): Promise<Response<T>> {
        const response = await fetch(this.url + url, {
            method,
            headers: { ...session?.headers, ...(body == undefined ? {} : { 'Content-Type': 'application/json' }) },
            body: (body == undefined) ? undefined : JSON.stringify(body)
        });

        const text = await response.text();
        let parsed: any = text;

        try {
            parsed = JSON.parse(text);
        } catch (exception) {
            // Alcune risposte non hanno un contenuto
        }

        return { status: response.status, body: parsed };
    }

    /**
     * Esegue una richiesta che deve andare a buon fine e ne restituisce il contenuto
     */
    async ok<T = any>(session: Session | undefined, method: string, url: string, body?: object): Promise<T> {
        const response = await this.request<T>(session, method, url, body);

        if(response.status >= 300)
            throw new Error(`${method} ${url}: ${response.status} ${JSON.stringify(response.body)}`);

        return response.body;
    }

    async login(email: string, password: string = PASSWORD): Promise<Session> {
        const { user, uuid, accessToken, refreshToken } = await this.ok(undefined, 'POST', 'user/login', { email, password });

        return { id: user.id, email, refreshToken, headers: { uuid, Authorization: 'Bearer ' + accessToken } };
    }

    /**
     * Apre una connessione in tempo reale e ne restituisce i messaggi, dopo la chiusura o un secondo.
     * Usa direttamente il protocollo di Socket.IO: 40 è la connessione accettata, 41 la disconnessione definitiva
     */
    async connect({ headers: { uuid }, refreshToken }: Session): Promise<{ closed: boolean, messages: string[] }> {
        const messages: string[] = [];
        const socket = new (globalThis as any).WebSocket(this.url.replace('http', 'ws') + 'socket.io/?EIO=4&transport=websocket');

        socket.onmessage = ({ data }: { data: string }) => {
            messages.push(data);

            if(data.startsWith('0'))
                socket.send('40' + JSON.stringify({ uuid, refreshToken }));
        };

        const closed = await new Promise<boolean>((resolve) => {
            socket.onclose = () => resolve(true);
            setTimeout(() => resolve(false), 1000);
        });
        socket.close();

        return { closed, messages: messages.map((message) => message.slice(0, 2)) };
    }

    /**
     * Crea un utente e ne apre la sessione
     */
    async createUser(role: Role = 'User'): Promise<Session> {
        const email = `utente${++this.count}@example.com`;

        await this.ok((role === 'User') ? undefined : this.admin, 'POST', 'user', {
            name: role, surname: 'Prova', email, password: PASSWORD, ...(role === 'User' ? {} : { role })
        });

        return this.login(email);
    }

    async createPlate(name: string, price: number): Promise<number> {
        const { id: categoryId } = await this.ok(this.admin, 'POST', 'category', { name: 'Categoria di ' + name });

        return (await this.ok(this.admin, 'POST', 'plate', { name, price, categoryId })).id;
    }

    async createTable(name: string, seats: number, waiters: Session[] = []): Promise<number> {
        return (await this.ok(this.admin, 'POST', 'table', {
            name, rotated: false, seats: Array(seats).fill(null), position: { x: 0, y: 0 }, size: { width: 200, height: 300 }, userIds: waiters.map(({ id }) => id)
        })).id;
    }

    async updateSettings(settings: object): Promise<void> {
        await this.ok(this.admin, 'PATCH', 'settings', { ...await this.ok(this.admin, 'GET', 'settings'), ...settings });
    }
}

/**
 * Prepara un piatto da inserire in un ordine
 */
export const item = (id: number, amount: number, notes: string = '') => ({
    id, amount, info: Array.from({ length: amount }, () => ({ status: 'new', notes }))
});
