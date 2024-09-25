export default interface Table {
    uuid: string,
    name: string,
    seats: number,
    rotated: boolean,
    position: { x: number, y: number },
    size: { width: number, height: number }
}