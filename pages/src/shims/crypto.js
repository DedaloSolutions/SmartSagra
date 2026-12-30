export const randomInt = (max) => Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 * max);

// Usato solo per il recupero della password, che senza email non arriva a nessuno
export const createHash = () => {
    let content = '';

    return {
        update(value) { content += value; return this; },
        digest: () => content
    };
};
