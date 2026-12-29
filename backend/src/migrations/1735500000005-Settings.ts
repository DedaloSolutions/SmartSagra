import { MigrationInterface, QueryRunner } from "typeorm";

export class Settings1735500000005 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('CREATE TABLE `settings` (`id` int NOT NULL, `paymentRequired` tinyint NOT NULL DEFAULT 0, PRIMARY KEY (`id`)) ENGINE=InnoDB');
        await queryRunner.query('INSERT INTO `settings` (`id`) VALUES (1)');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP TABLE `settings`');
    }
}
