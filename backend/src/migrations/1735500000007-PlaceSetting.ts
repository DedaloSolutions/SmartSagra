import { MigrationInterface, QueryRunner } from "typeorm";

import { PLACE_ID } from "../common/place";

export class PlaceSetting1735500000007 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Il coperto è riconosciuto dal suo id: se è già presente, lo lascio com'è
        const plates = await queryRunner.query('SELECT `id` FROM `plate` WHERE `id` = ?', [ PLACE_ID ]);

        if(plates.length > 0)
            return;

        const { insertId } = await queryRunner.query("INSERT INTO `category` (`name`) VALUES ('Coperto')");
        await queryRunner.query("INSERT INTO `plate` (`id`, `name`, `price`, `description`, `allergens`, `soldOut`, `categoryId`) VALUES (?, 'Coperto', 0, '', '[]', 0, ?)", [ PLACE_ID, insertId ]);
    }

    public async down(): Promise<void> {
        // Il coperto può essere già presente negli ordini, quindi non viene eliminato
    }
}
