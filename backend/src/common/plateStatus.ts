// 'unavailable' indica una porzione finita in cucina, che il cameriere deve sostituire o togliere
export type PlateStatus = 'new' | 'sent' | 'ready' | 'delivered' | 'unavailable';

export interface PlateInfo {
    status: PlateStatus,
    notes: string,

    // Istanti in cui il piatto è stato inviato alla cucina e segnato come pronto
    sentAt?: string,
    readyAt?: string,

    // Parte del prezzo offerta dalla sagra, quando la porzione ne sostituisce una finita che costava meno
    offered?: number
}

export const PLATE_STATUSES: PlateStatus[] = ['new', 'sent', 'ready', 'delivered', 'unavailable'];

type Transitions = Partial<Record<PlateStatus, PlateStatus[]>>;

// Il cameriere può consegnare direttamente ciò che non passa dalla cucina, come bevande e coperti
const WAITER: Transitions = { new: ['sent', 'delivered'], ready: ['delivered'] };

// Il cuoco può annullare un piatto segnato come pronto per errore
const COOK: Transitions = { sent: ['ready', 'unavailable'], ready: ['sent'] };

/**
 * Controlla se un ruolo può cambiare lo stato di un piatto
 */
export function canChangeStatus(role: string, from: PlateStatus, to: PlateStatus): boolean {
    const allowed = [
        ...(['Waiter', 'Administrator'].includes(role) ? [WAITER] : []),
        ...(['Cook', 'Administrator'].includes(role) ? [COOK] : [])
    ];

    return allowed.some((transitions) => transitions[from]?.includes(to));
}

/**
 * Restituisce il piatto con il nuovo stato
 */
export function changeStatus(info: PlateInfo, status: PlateStatus): PlateInfo {
    const now = new Date().toISOString();

    // Se il cuoco annulla un piatto pronto, conservo l'attesa originale
    if(status === 'sent')
        return { ...info, status, sentAt: info.sentAt || now, readyAt: undefined };

    if(status === 'ready')
        return { ...info, status, readyAt: now };

    return { ...info, status };
}

/**
 * Aggiorna solo le note: lo stato si cambia con la richiesta dedicata, così una copia non aggiornata non può sovrascriverlo
 */
export function mergeInfo(received: PlateInfo[], current: PlateInfo[] = []): PlateInfo[] {
    return received.map(({ notes }, index) => ({ ...(current[index] || { status: 'new' }), notes }));
}
