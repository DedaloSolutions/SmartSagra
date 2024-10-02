export default interface PlateAmount {
    id: number,
    amount: number,
    info: Array<{
        status: 'new' | 'sent' | 'delivered',
        notes: string
    }>
}