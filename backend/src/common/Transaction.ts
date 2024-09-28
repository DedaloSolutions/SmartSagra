import { EntityManager } from "typeorm";
import AppDataSource from "../models";

export interface Transaction {
    manager: EntityManager,
    commit: () => Promise<void>,
    rollback: () => Promise<void>
}

export async function getTransaction(): Promise<Transaction> {
    const queryRunner = AppDataSource.createQueryRunner();

    // establish real database connection using our new query runner
    await queryRunner.connect();

    // lets now open a new transaction:
    await queryRunner.startTransaction();

    return {
        manager: queryRunner.manager,
        commit: async () => {
            // Confermo le modifiche al database
            await queryRunner.commitTransaction();

            // Rilascio il query runner
            await queryRunner.release();
        },
        rollback: async () => {
            // Annullo le modifiche al database
            await queryRunner.rollbackTransaction();

            // Rilascio il query runner
            await queryRunner.release();
        }
    }
}