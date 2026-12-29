import { MigrationInterface, QueryRunner } from "typeorm";

export class PlateSnapshot1735500000001 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // I prezzi diventano decimali esatti
        await queryRunner.query('ALTER TABLE `plate` MODIFY `price` decimal(10,2) NOT NULL');

        // Nome e prezzo del piatto al momento dell'ordine
        await queryRunner.query('ALTER TABLE `plate_amount` ADD `name` varchar(255) NOT NULL, ADD `price` decimal(10,2) NOT NULL');
        await queryRunner.query('UPDATE `plate_amount` INNER JOIN `plate` ON `plate`.`id` = `plate_amount`.`plateId` SET `plate_amount`.`name` = `plate`.`name`, `plate_amount`.`price` = `plate`.`price`');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE `plate_amount` DROP COLUMN `price`, DROP COLUMN `name`');
        await queryRunner.query('ALTER TABLE `plate` MODIFY `price` float NOT NULL');
    }
}
