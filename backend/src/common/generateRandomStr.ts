import { randomInt } from 'crypto';

export default (length: number, charset: string = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"): string => {
    let randomString = "";

    // Uso un generatore crittografico, perché queste stringhe sono usate come token e password
    for(let i = 0; i < length; i++)
        randomString += charset.charAt(randomInt(charset.length));

    return randomString;
}
