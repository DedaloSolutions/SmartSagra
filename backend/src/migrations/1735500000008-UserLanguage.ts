import { MigrationInterface, QueryRunner } from "typeorm";

export class UserLanguage1735500000008 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query("ALTER TABLE `user` ADD `language` varchar(2) NOT NULL DEFAULT 'it'");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE `user` DROP COLUMN `language`');
    }
}
