import { MigrationInterface, QueryRunner } from "typeorm";

export class PhoneBookings1735500000009 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE `booking` MODIFY `userId` int NULL');
        await queryRunner.query('ALTER TABLE `booking` ADD `phone` varchar(30) NULL');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Senza un cliente collegato, le prenotazioni telefoniche non possono essere conservate
        await queryRunner.query('DELETE FROM `booking` WHERE `userId` IS NULL');
        await queryRunner.query('ALTER TABLE `booking` DROP COLUMN `phone`');
        await queryRunner.query('ALTER TABLE `booking` MODIFY `userId` int NOT NULL');
    }
}
