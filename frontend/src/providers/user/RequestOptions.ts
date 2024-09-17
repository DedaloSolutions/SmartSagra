export interface RequestOptions {
    headers?: { [header: string]: string | string[] },
    query?: { [key: string]: string | number | string[] | number[] },
    body?: any,
    
    blob?: boolean, // Indica se restituire un blob o meno
    showErrorToast?: boolean, // Mostra un toast d'errore, in caso di errore; default: false
    reject?: boolean, // Indica se rimbalzare l'eccezione all'esterno; default: true
    castException?: boolean, // Indica se castare un'eccezione casuale verso una RestException prefefinita; default: true
    retryWhenUnauthorized?: boolean, // Indica se tentare nuovamente la richiesta dopo una risposta 401 e aver aggiornato l'access token.
    uploadProgress?: (percent: number) => Promise<void> | void, // Callback per tenere traccia del caricamento della richiesta
    abort?: () => Promise<void> | void // Callback da richiamare per annullare il caricamento
}