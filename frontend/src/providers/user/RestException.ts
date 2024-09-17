import { HttpErrorResponse } from "@angular/common/http";

export class RestException { 
    protected _status: number;
    protected _message: string;
    protected _field?: string;
    protected _info?: any;

    constructor(status: number, message: string, field?: string, info?: any) {
      this._status = status;
      this._message = message;
      this._field = field;
      this._info = info;
    }
  
    get status(): number {
      return this._status;
    }
  
    get message(): string {
      return this._message;
    }

    get field(): string | undefined {
      return this._field;
    }

    get info(): any {
      return this._info;
    }
  }