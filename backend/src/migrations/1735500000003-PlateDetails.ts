import { MigrationInterface, QueryRunner } from "typeorm";

export class PlateDetails1735500000003 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query("ALTER TABLE `plate` ADD `description` varchar(500) NOT NULL DEFAULT '', ADD `allergens` json NOT NULL, ADD `soldOut` tinyint NOT NULL DEFAULT 0");
        await queryRunner.query("UPDATE `plate` SET `allergens` = '[]'");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE `plate` DROP COLUMN `soldOut`, DROP COLUMN `allergens`, DROP COLUMN `description`');
    }
}
