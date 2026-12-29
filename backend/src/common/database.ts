import AppDataSource from '../models';

/**
 * Apre la connessione al database, scambiando le date sempre in UTC: il fuso orario del database può essere diverso da quello del server
 */
export default async function initDatabase(): Promise<void> {
    await AppDataSource.initialize();

    const query = "SET time_zone = '+00:00'";

    // Imposto le connessioni future e quella già aperta dall'inizializzazione
    (AppDataSource.driver as any).pool.on('connection', (connection: { query: (sql: string) => void }) => connection.query(query));
    await AppDataSource.query(query);
}
