import { MigrationInterface, QueryRunner } from "typeorm";

export class Payments1735500000004 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE `order` ADD `paid` decimal(10,2) NOT NULL DEFAULT 0.00');
        await queryRunner.query('CREATE TABLE `payment` (`id` int NOT NULL AUTO_INCREMENT, `method` varchar(255) NOT NULL, `amount` decimal(10,2) NOT NULL, `received` decimal(10,2) NULL, `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), `cancelledAt` datetime NULL, `orderId` int NOT NULL, `cashierId` int NULL, PRIMARY KEY (`id`)) ENGINE=InnoDB');
        await queryRunner.query('ALTER TABLE `payment` ADD CONSTRAINT `FK_d09d285fe1645cd2f0db811e293` FOREIGN KEY (`orderId`) REFERENCES `order`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION');
        await queryRunner.query('ALTER TABLE `payment` ADD CONSTRAINT `FK_3015fa9f0c45708cb1dd67f02ee` FOREIGN KEY (`cashierId`) REFERENCES `user`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP TABLE `payment`');
        await queryRunner.query('ALTER TABLE `order` DROP COLUMN `paid`');
    }
}
