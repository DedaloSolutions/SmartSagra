// Il server è nel browser di chi prova la demo: il token deve solo scadere, non resistere a una manomissione
const MINUTES = 5;

const sign = (payload) => btoa(JSON.stringify({ ...payload, exp: Date.now() + MINUTES * 60000 }));

const verify = (token) => {
    const payload = JSON.parse(atob(token));

    if(!(payload.exp > Date.now()))
        throw new Error('jwt expired');

    return payload;
};

export default { sign, verify };
