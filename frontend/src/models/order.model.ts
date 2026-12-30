import Group from "./group.model";
import PlateAmount from "./plate-amount.model";

// Piatto finito in cucina dopo l'ordine, con il nome di quello che l'ha sostituito
export interface OrderChange {
    name: string,
    replacement: string | null
}

export default interface Order {
    id: number,
    createdAt: string,
    plates: PlateAmount[],
    paid?: number, // Importo già pagato, presente solo negli ordini già inviati
    changes?: OrderChange[],
    groupId?: number
}