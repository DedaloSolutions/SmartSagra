import Group from "./group.model";

export default interface Table {
    id: number,
    name: string,
    seats: Array<number | null>,
    rotated: boolean,
    position: { x: number, y: number },
    size: { width: number, height: number },

    groups?: Group[]
}