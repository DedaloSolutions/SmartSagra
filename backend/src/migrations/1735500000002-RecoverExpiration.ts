import { MigrationInterface, QueryRunner } from "typeorm";

export class RecoverExpiration1735500000002 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE `user` ADD `recover_expiresAt` timestamp NULL');

        // I token precedenti non avevano una scadenza ed erano salvati in chiaro
        await queryRunner.query('UPDATE `user` SET `recover_token` = NULL');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE `user` DROP COLUMN `recover_expiresAt`');
    }
}
