// Il driver restituisce i decimali come stringhe: li converto in numeri
export default {
    to: (value?: number) => value,
    from: (value?: string | null) => (value == undefined) ? value : Number.parseFloat(value)
};
