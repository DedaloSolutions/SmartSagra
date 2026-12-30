import { MigrationInterface, QueryRunner } from "typeorm";

export class MenuOrder1735500000011 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        for(const table of [ 'category', 'plate' ]) {
            await queryRunner.query(`ALTER TABLE \`${table}\` ADD \`position\` int NOT NULL DEFAULT 0`);

            // Il menu esistente mantiene l'ordine di inserimento
            await queryRunner.query(`UPDATE \`${table}\` SET \`position\` = \`id\``);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE `plate` DROP COLUMN `position`');
        await queryRunner.query('ALTER TABLE `category` DROP COLUMN `position`');
    }
}
