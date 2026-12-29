import { API_URL, EMAILS, PASSWORD, Role } from './env';

export interface Session {
    id: number,
    uuid: string,
    accessToken: string,
    refreshToken: string
}

/**
 * Esegue una richiesta al backend, che deve andare a buon fine
 */
export async function api<T = any>(session: Session | undefined, method: string, path: string, body?: object): Promise<T> {
    const response = await fetch(API_URL + '/' + path, {
        method,
        headers: {
            ...(session == undefined ? {} : { uuid: session.uuid, Authorization: 'Bearer ' + session.accessToken }),
            ...(body == undefined ? {} : { 'Content-Type': 'application/json' })
        },
        body: (body == undefined) ? undefined : JSON.stringify(body)
    });

    const text = await response.text();

    if(!response.ok)
        throw new Error(`${method} ${path}: ${response.status} ${text}`);

    return (text.length === 0) ? undefined : JSON.parse(text);
}

export const login = (role: Role): Promise<Session> => loginAs(EMAILS[role]);

export async function loginAs(email: string): Promise<Session> {
    const { user, uuid, accessToken, refreshToken } = await api(undefined, 'POST', 'user/login', { email, password: PASSWORD });

    return { id: user.id, uuid, accessToken, refreshToken };
}
