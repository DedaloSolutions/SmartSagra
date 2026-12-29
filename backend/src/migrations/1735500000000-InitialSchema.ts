import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1735500000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // I database creati prima delle migrazioni hanno già queste tabelle
        if(await queryRunner.hasTable('user'))
            return;

        await queryRunner.query("CREATE TABLE `role` (`name` varchar(255) NOT NULL, PRIMARY KEY (`name`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `device` (`uuid` varchar(255) NOT NULL, PRIMARY KEY (`uuid`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `session` (`id` int NOT NULL AUTO_INCREMENT, `token` varchar(255) NOT NULL, `agent` varchar(255) NOT NULL, `ip` varchar(255) NOT NULL, `createdAt` timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), `lastUsedAt` timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), `logoutAt` timestamp NULL, `userId` int NOT NULL, `deviceUuid` varchar(255) NOT NULL, UNIQUE INDEX `IDX_232f8e85d7633bd6ddfad42169` (`token`), PRIMARY KEY (`id`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `user` (`id` int NOT NULL AUTO_INCREMENT, `name` varchar(255) NOT NULL, `surname` varchar(255) NOT NULL, `email` varchar(255) NOT NULL, `email_token` varchar(255) NULL, `recover_token` varchar(255) NULL, `deletedAt` datetime(6) NULL, `roleName` varchar(255) NOT NULL, UNIQUE INDEX `email` (`email`), UNIQUE INDEX `IDX_1370453a688a2c142edd2a753b` (`email_token`), UNIQUE INDEX `IDX_e93cb5df0d0430a1e8ee83e00a` (`recover_token`), PRIMARY KEY (`id`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `password` (`hash` varchar(255) NOT NULL, `createdAt` timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), `userId` int NOT NULL, PRIMARY KEY (`hash`, `userId`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `category` (`id` int NOT NULL AUTO_INCREMENT, `name` varchar(255) NOT NULL, `deletedAt` datetime(6) NULL, PRIMARY KEY (`id`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `plate` (`id` int NOT NULL AUTO_INCREMENT, `name` varchar(255) NOT NULL, `price` float NOT NULL, `deletedAt` datetime(6) NULL, `categoryId` int NOT NULL, PRIMARY KEY (`id`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `plate_amount` (`amount` int NOT NULL, `info` json NOT NULL, `orderId` int NOT NULL, `plateId` int NOT NULL, PRIMARY KEY (`orderId`, `plateId`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `order` (`id` int NOT NULL AUTO_INCREMENT, `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), `deletedAt` datetime(6) NULL, `userId` int NOT NULL, `groupId` int NULL, PRIMARY KEY (`id`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `group` (`id` int NOT NULL AUTO_INCREMENT, `name` varchar(255) NOT NULL, `color` varchar(255) NOT NULL, `deletedAt` datetime(6) NULL, `tableId` int NOT NULL, PRIMARY KEY (`id`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `table` (`id` int NOT NULL AUTO_INCREMENT, `name` varchar(255) NOT NULL, `rotated` tinyint NOT NULL, `seats` json NOT NULL, `positionX` int NOT NULL, `positionY` int NOT NULL, `width` int NOT NULL, `height` int NOT NULL, `deletedAt` datetime(6) NULL, PRIMARY KEY (`id`)) ENGINE=InnoDB");
        await queryRunner.query("CREATE TABLE `fk_waiter_table` (`tableId` int NOT NULL, `userId` int NOT NULL, INDEX `IDX_b61a1a78be24fae2c1a717b31b` (`tableId`), INDEX `IDX_23a6f60c5faaa9f8a376835951` (`userId`), PRIMARY KEY (`tableId`, `userId`)) ENGINE=InnoDB");
        await queryRunner.query("ALTER TABLE `session` ADD CONSTRAINT `FK_3d2f174ef04fb312fdebd0ddc53` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION");
        await queryRunner.query("ALTER TABLE `session` ADD CONSTRAINT `FK_0f77606b393879870a508a40dba` FOREIGN KEY (`deviceUuid`) REFERENCES `device`(`uuid`) ON DELETE NO ACTION ON UPDATE NO ACTION");
        await queryRunner.query("ALTER TABLE `user` ADD CONSTRAINT `FK_ccf9b0ec984324d7ad5f861a493` FOREIGN KEY (`roleName`) REFERENCES `role`(`name`) ON DELETE NO ACTION ON UPDATE NO ACTION");
        await queryRunner.query("ALTER TABLE `password` ADD CONSTRAINT `FK_dc877602e08545367e6f85b02e5` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION");
        await queryRunner.query("ALTER TABLE `plate` ADD CONSTRAINT `FK_8a6dd6e0b641b064165bfd8fd0a` FOREIGN KEY (`categoryId`) REFERENCES `category`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION");
        await queryRunner.query("ALTER TABLE `plate_amount` ADD CONSTRAINT `FK_d051e729eb0c4bdb67c7edd90c6` FOREIGN KEY (`orderId`) REFERENCES `order`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION");
        await queryRunner.query("ALTER TABLE `plate_amount` ADD CONSTRAINT `FK_c06f15012bc6bd2386889883fdd` FOREIGN KEY (`plateId`) REFERENCES `plate`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION");
        await queryRunner.query("ALTER TABLE `order` ADD CONSTRAINT `FK_caabe91507b3379c7ba73637b84` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION");
        await queryRunner.query("ALTER TABLE `order` ADD CONSTRAINT `FK_0c38225cd12fdee2f2b28f7db79` FOREIGN KEY (`groupId`) REFERENCES `group`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION");
        await queryRunner.query("ALTER TABLE `group` ADD CONSTRAINT `FK_f46e049189aea6e440888bcefac` FOREIGN KEY (`tableId`) REFERENCES `table`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION");
        await queryRunner.query("ALTER TABLE `fk_waiter_table` ADD CONSTRAINT `FK_b61a1a78be24fae2c1a717b31b1` FOREIGN KEY (`tableId`) REFERENCES `table`(`id`) ON DELETE CASCADE ON UPDATE CASCADE");
        await queryRunner.query("ALTER TABLE `fk_waiter_table` ADD CONSTRAINT `FK_23a6f60c5faaa9f8a376835951d` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('SET FOREIGN_KEY_CHECKS = 0');

        await queryRunner.query('DROP TABLE `role`');
        await queryRunner.query('DROP TABLE `device`');
        await queryRunner.query('DROP TABLE `session`');
        await queryRunner.query('DROP TABLE `user`');
        await queryRunner.query('DROP TABLE `password`');
        await queryRunner.query('DROP TABLE `category`');
        await queryRunner.query('DROP TABLE `plate`');
        await queryRunner.query('DROP TABLE `plate_amount`');
        await queryRunner.query('DROP TABLE `order`');
        await queryRunner.query('DROP TABLE `group`');
        await queryRunner.query('DROP TABLE `table`');
        await queryRunner.query('DROP TABLE `fk_waiter_table`');

        await queryRunner.query('SET FOREIGN_KEY_CHECKS = 1');
    }
}
