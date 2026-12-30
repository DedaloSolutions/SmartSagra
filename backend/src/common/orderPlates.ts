import RestException from './RestException';
import { PLATE_STATUSES, PlateInfo } from './plateStatus';

export interface RequestedPlate {
    id: number,
    amount: number,
    info: PlateInfo[]
}

const MAX_NOTES_LENGTH: number = 200;

/**
 * Controlla se una nota può essere salvata
 */
export function isValidNotes(notes: unknown): notes is string {
    return typeof notes === 'string' && notes.length <= MAX_NOTES_LENGTH;
}

/**
 * Controlla che i piatti ricevuti in una richiesta abbiano le proprietà corrette
 */
export function validatePlates(plates: unknown): asserts plates is RequestedPlate[] {
    const valid = Array.isArray(plates) && plates.every(
        (plate) => Number.isInteger(plate?.id) && plate.id > 0 &&
                   Number.isInteger(plate.amount) && plate.amount > 0 &&
                   Array.isArray(plate.info) && plate.info.length === plate.amount &&
                   plate.info.every((info: any) => PLATE_STATUSES.includes(info?.status) && isValidNotes(info.notes))
    );

    if(!valid)
        throw new RestException('Invalid plates', undefined, 400);
}

/**
 * Controlla che nessuno dei piatti sia esaurito
 */
export function checkSoldOut(plates: Array<{ id: number, name: string, soldOut: boolean }>): void {
    const soldOut = plates.filter(({ soldOut }) => soldOut);

    if(soldOut.length > 0)
        throw new RestException('Some plates are sold out', undefined, 409, { plates: soldOut.map(({ name }) => name), platesId: soldOut.map(({ id }) => id) });
}
