export default interface Report {
  revenue: { total: number, cash: number, online: number, count: number },
  cancelled: { count: number, amount: number },
  refunds: { count: number, amount: number, pending: number }, // Pending è quanto i clienti devono ancora ritirare
  orders: { count: number, covers: number, total: number, offered: number, due: number },
  trend: Array<{ at: string, amount: number }>, // Un'ora (HH:mm) o un giorno (AAAA-MM-GG)
  plates: Array<{ id: number, name: string, amount: number, total: number }>,
  cashiers: Array<{ id: number, name: string, surname: string, count: number, amount: number }>
}
