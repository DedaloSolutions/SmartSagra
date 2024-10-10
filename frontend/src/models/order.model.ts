import Group from "./group.model";
import PlateAmount from "./plate-amount.model";

export default interface Order {
    id: number,
    createdAt: string,
    plates: PlateAmount[],
    groupId?: number
}