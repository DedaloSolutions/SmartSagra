import { DataSource as TypeOrmDataSource, SelectQueryBuilder, getMetadataArgsStorage } from 'typeorm/browser';
import initSqlJs from 'sql.js';

export * from 'typeorm/browser';

// La connessione è una sola e le richieste sono eseguite una alla volta: i blocchi delle righe non servono
SelectQueryBuilder.prototype.createLockExpression = () => '';

const pad = (value) => String(value).padStart(2, '0');

// Le funzioni di MariaDB usate dal backend che SQLite non ha
const FUNCTIONS = {
    DATE_FORMAT: (value, format) => {
        const date = new Date(value.replace(' ', 'T') + 'Z');
        const parts = { Y: date.getUTCFullYear(), m: pad(date.getUTCMonth() + 1), d: pad(date.getUTCDate()), H: pad(date.getUTCHours()) };

        return format.replace(/%([YmdH])/g, (_, key) => parts[key]);
    },
    IF: (condition, yes, no) => condition ? yes : no
};

/**
 * Il database del backend, sostituito da SQLite in memoria
 */
export class DataSource extends TypeOrmDataSource {
    constructor() {
        super({ type: 'sqljs', driver: initSqlJs, sqlJsConfig: { locateFile: () => new URL('sql-wasm.wasm', self.location.href).href }, synchronize: true });
    }

    async initialize() {
        const { columns, tables } = getMetadataArgsStorage();

        for(const { options } of columns)
            if(options.type === 'timestamp')
                options.type = 'datetime';

        this.setOptions({ entities: tables.map(({ target }) => target) });
        // Senza i millesimi, due righe inserite nello stesso secondo non avrebbero un ordine
        this.driver.mappedDataTypes.createDateDefault = "strftime('%Y-%m-%d %H:%M:%f', 'now')";
        await super.initialize();

        for(const [ name, callback ] of Object.entries(FUNCTIONS))
            this.driver.databaseConnection.create_function(name, callback);

        // Il backend riconosce i valori duplicati dal messaggio di MariaDB
        const queryRunner = this.driver.createQueryRunner();
        const query = queryRunner.query;

        queryRunner.query = async function(...args) {
            try {
                return await query.apply(this, args);
            } catch (exception) {
                const [ , field ] = /UNIQUE constraint failed: \w+\.(\w+)/.exec(exception.message) ?? [];

                if(field != undefined)
                    exception.message = `Duplicate entry for key '${field}'`;

                throw exception;
            }
        };

        return this;
    }
}
