import { Preferences } from '@capacitor/preferences';

export default class Setting<T = any> {
    protected _name: string;
    protected _value: T;

    constructor(name: string, value: T) {
        this._name = name;
        this._value = value;
    }

    get name(): string {
        return this._name;
    }

    get value(): T {
        return this._value;
    }



    static async get<T = any>(name: string, strict: 'always'): Promise<Setting<T>>
    static async get<T = any>(name: string, strict?: 'cast'): Promise<Setting<T | null>>
    static async get<T = any>(name: string, strict: 'never'): Promise<Setting<T> | null>
    static async get<T = any>(name: string, strict?: 'always' | 'cast' | 'never'): Promise<Setting<T | null> | null> {
        // Cerco l'impostazione nel database
        const { value } = await Preferences.get({ key: name });

        // Se non l'ho trovata
        if(value == undefined) {
            if(strict === 'always')
                throw new Error('Setting not found');

            if(strict === undefined || strict === 'cast')
                return new Setting(name, null);

            // Altrimenti restituisco null
            return null;
        }

        // Restituisco l'impostazione
        return new Setting(name, JSON.parse(value));
    }

    async set(value?: T): Promise<void> {
        await Preferences.set({ key: this._name, value: JSON.stringify(value || this._value) });
        this._value = (value || this._value);
    }
}