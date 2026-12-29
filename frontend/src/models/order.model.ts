import Group from "./group.model";
import PlateAmount from "./plate-amount.model";

export default interface Order {
    id: number,
    createdAt: string,
    plates: PlateAmount[],
    paid?: number, // Importo già pagato, presente solo negli ordini già inviati
    groupId?: number
}