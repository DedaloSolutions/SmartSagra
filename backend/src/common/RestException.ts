export default class RestException {
    protected _message: string;
    protected _field?: string;
    protected _status: number = 500;
    protected _info: { [key: string]: any };

    constructor(message: string, field?: string, status: number = 500, info: { [key: string]: any } = {}) {
        this._message = message;
        this._field = field;
        this._status = status;
        this._info = info;
    }

    get status(): number {
        return this._status;
    }


    toJSON() {
        return {
            message: this._message,
            field: this._field,
            ...this._info
        }
    }
}