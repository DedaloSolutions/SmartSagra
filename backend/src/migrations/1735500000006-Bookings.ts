import { MigrationInterface, QueryRunner } from "typeorm";

export class Bookings1735500000006 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query("ALTER TABLE `settings` ADD `days` json NULL, ADD `openAt` varchar(5) NOT NULL DEFAULT '19:00', ADD `closeAt` varchar(5) NOT NULL DEFAULT '23:30', ADD `shiftDuration` int NOT NULL DEFAULT '90', ADD `bookableQuota` int NOT NULL DEFAULT '50', ADD `holdMinutes` int NOT NULL DEFAULT '20'");
        await queryRunner.query("UPDATE `settings` SET `days` = '[]'");
        await queryRunner.query('ALTER TABLE `settings` MODIFY `days` json NOT NULL');

        await queryRunner.query('ALTER TABLE `group` ADD `people` int NULL');

        await queryRunner.query('CREATE TABLE `booking` (`id` int NOT NULL AUTO_INCREMENT, `day` varchar(10) NOT NULL, `startAt` datetime NOT NULL, `endAt` datetime NOT NULL, `people` int NOT NULL, `name` varchar(255) NOT NULL, `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), `arrivedAt` datetime NULL, `cancelledAt` datetime NULL, `userId` int NOT NULL, `tableId` int NOT NULL, `groupId` int NULL, PRIMARY KEY (`id`)) ENGINE=InnoDB');
        await queryRunner.query('ALTER TABLE `booking` ADD CONSTRAINT `FK_336b3f4a235460dc93645fbf222` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION');
        await queryRunner.query('ALTER TABLE `booking` ADD CONSTRAINT `FK_c7d32a3c5c0a2a6649afd7f7f47` FOREIGN KEY (`tableId`) REFERENCES `table`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION');
        await queryRunner.query('ALTER TABLE `booking` ADD CONSTRAINT `FK_9639fbe48b0a00869631ba6ab80` FOREIGN KEY (`groupId`) REFERENCES `group`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP TABLE `booking`');
        await queryRunner.query('ALTER TABLE `group` DROP COLUMN `people`');
        await queryRunner.query('ALTER TABLE `settings` DROP COLUMN `days`, DROP COLUMN `openAt`, DROP COLUMN `closeAt`, DROP COLUMN `shiftDuration`, DROP COLUMN `bookableQuota`, DROP COLUMN `holdMinutes`');
    }
}
