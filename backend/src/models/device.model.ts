import { BaseEntity, Entity, OneToMany, QueryFailedError, PrimaryColumn } from "typeorm";
import { Transaction } from "../common/Transaction";
import Session from "./session.model";

import generateRandomStr from "../common/generateRandomStr";


@Entity()
export default class Device extends BaseEntity {
    @PrimaryColumn()
    uuid: string;

    @OneToMany(() => Session, (session) => session.device)
    sessions: Session[];


    static async generate(transaction?: Transaction) {
        // Inizializzo il dispositivo
        const device = new Device();

        while(true) {
            try {
                // Genero un codice casuale per l'uuid del dispositivo
                device.uuid = generateRandomStr(128);

                if(transaction == undefined)
                    // Salvo il dispositivo
                    await device.save();
                else
                    // Salvo il dispositivo usando la transaction
                    await transaction.manager.save(device);
            } catch (exception) {
                // Se l'eccezione è relativa alla query
                if(exception instanceof QueryFailedError)
                    if(exception.message.startsWith('Duplicate entry') || exception.message.startsWith('ER_DUP_ENTRY')) {
                        let field = exception.message.substring(0, exception.message.length - 1);
                        field = field.substring(field.lastIndexOf('\'') + 1);

                        // Se è il campo uuid duplicato, tento di generarne uno nuovo
                        if(field === 'uuid')
                            continue;
                    }

                // Se arrivo fin qui, rimbalzo l'eccezione
                throw exception;
            }

            // Esco dal ciclo
            break;
        }

        // Restituisco il dispositivo
        return device;
    }

    toJSON() {
        return this.uuid;
    }
}