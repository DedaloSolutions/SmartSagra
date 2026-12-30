// I campi e i file del modulo sono già separati da chi riceve la richiesta
export class IncomingForm {
    parse({ files }, callback) {
        callback(null, {}, files ?? {});
    }
}
