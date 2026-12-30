import { MigrationInterface, QueryRunner } from "typeorm";

export class FinishedPlates1735500000010 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE `settings` ADD `bookingsEnabled` tinyint NOT NULL DEFAULT 1');
        await queryRunner.query('ALTER TABLE `order` ADD `changes` json NULL');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE `order` DROP COLUMN `changes`');
        await queryRunner.query('ALTER TABLE `settings` DROP COLUMN `bookingsEnabled`');
    }
}
