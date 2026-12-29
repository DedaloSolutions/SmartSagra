import { BaseEntity, DataSource, DataSourceOptions, FindOptionsWhere } from "typeorm";
import { getTransaction, Transaction } from "../common/Transaction";

import path from 'path';
import fs from 'fs';

// Creo la connessione al database e la esporto
const options: DataSourceOptions = {
    type: "mariadb",
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '3306'),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    synchronize: false,
    migrationsRun: true,
    logging: false,
    timezone: 'Z',
    entities: ['src/models/*.model.js', 'src/models/*.model.ts'],
    migrations: [path.join(__dirname, '..', 'migrations', '*.{js,ts}')],
    subscribers: [],
}

const AppDataSource = new DataSource(options);

export default AppDataSource;



// Imposto tutti i modelli
import Role from "./role.model";
import Password from "./password.model";
import User from './user.model';
import Device from "./device.model";
import Session from "./session.model";

import Table from './table.model';
import Plate from "./plate.model";
import Category from "./category.model";
import Order from "./order.model";
import PlateAmount from "./plate-amount.model";
import Group from "./group.model";
import Payment from "./payment.model";
import Settings from "./settings.model";
import Booking from "./booking.model";

// Esporto tutti i modelli
export {
    Role,
    User,
    Password,
    Session,
    Device,

    Table,
    Plate,
    Category,
    Order,
    PlateAmount,
    Group,
    Payment,
    Settings,
    Booking
}