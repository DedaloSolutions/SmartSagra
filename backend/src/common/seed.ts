import { Role, User } from "../models";
import Log from "./Log";
import { isDemo } from "../demo";

const ROLES: string[] = ['User', 'Cashier', 'Receptionist', 'Waiter', 'Cook', 'Administrator'];

/**
 * Inserisce i dati indispensabili al funzionamento, se non sono già presenti
 */
export default async function seed(): Promise<void> {
    // Inserisco i ruoli mancanti
    for(const name of ROLES)
        if(!await Role.existsBy({ name })) {
            await Role.insert({ name });
            Log.log(`Ruolo ${name} creato`, 'DB');
        }

    // Se è già presente un amministratore, esco dalla funzione
    if(await User.existsBy({ roleName: 'Administrator' }))
        return;

    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;

    if(!email || !password) {
        // La demo ha già il proprio
        if(isDemo())
            return;

        Log.warn('Nessun amministratore presente: imposta ADMIN_EMAIL e ADMIN_PASSWORD per crearlo all\'avvio', 'DB');
        return;
    }

    // Creo il primo amministratore
    await User.add({ name: 'Admin', surname: 'SmartSagra', email, password }, { role: 'Administrator' });
    Log.log(`Amministratore ${email} creato`, 'DB');
}
