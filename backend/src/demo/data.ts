import { Allergen } from '../common/allergens';

export const PASSWORD: string = 'SagraDemo1!';

// Un utente per ogni ruolo, mostrati nella schermata di accesso
export const ACCOUNTS = [
    { role: 'User', name: 'Anna', surname: 'Rossi', email: 'cliente@example.com' },
    { role: 'Cashier', name: 'Carla', surname: 'Bianchi', email: 'cassa@example.com' },
    { role: 'Receptionist', name: 'Rita', surname: 'Galli', email: 'accoglienza@example.com' },
    { role: 'Waiter', name: 'Marco', surname: 'Verdi', email: 'cameriere@example.com' },
    { role: 'Cook', name: 'Piero', surname: 'Conti', email: 'cucina@example.com' },
    { role: 'Administrator', name: 'Ada', surname: 'Moretti', email: 'admin@example.com' }
];

export const CUSTOMERS = [
    { name: 'Luca', surname: 'Ferri', email: 'luca.ferri@example.com' },
    { name: 'Sara', surname: 'Colombo', email: 'sara.colombo@example.com' },
    { name: 'Davide', surname: 'Marino', email: 'davide.marino@example.com' }
];

interface DemoPlate {
    key: string,
    picture?: string, // Nome del file con l'immagine, se diverso dalla chiave
    name: string,
    price: number,
    description?: string,
    allergens?: Allergen[],
    soldOut?: boolean
}

// Menu della Sagra delle Tagliatelle di Cremolino (AL), luglio 2024
export const COVER: Pick<DemoPlate, 'name' | 'price' | 'allergens'> = { name: 'Coperto e pane', price: 1, allergens: ['gluten'] };

export const MENU: { [category: string]: DemoPlate[] } = {
    'Primi': [
        { key: 'ragu', name: 'Tagliatelle al ragù', price: 6, allergens: ['gluten', 'eggs', 'sulphites'] },
        { key: 'funghi', name: 'Tagliatelle ai funghi', price: 6, allergens: ['gluten', 'eggs', 'milk', 'sulphites'] },
        { key: 'lepre', name: 'Tagliatelle alla lepre', price: 6, allergens: ['gluten', 'eggs', 'milk', 'celery', 'sulphites'] },
        { key: 'erbe', name: 'Tagliatelle alle erbe aromatiche', price: 6, allergens: ['gluten', 'eggs', 'milk', 'sulphites'] }
    ],
    'Secondi': [
        { key: 'salsiccia', name: 'Salsiccia alla piastra', price: 6, allergens: ['sulphites'] },
        { key: 'braciola', name: 'Braciola', price: 6 },
        { key: 'galletto', name: 'Galletto alla piastra', price: 7, soldOut: true },
        { key: 'coniglio', name: 'Coniglio alla cremolinese', price: 8, allergens: ['milk'] }
    ],
    'Contorni e formaggi': [
        { key: 'patatine', name: 'Patatine fritte', price: 3, allergens: ['peanuts'] },
        { key: 'peperonata', name: 'Peperonata', price: 3.5 },
        { key: 'robiola', name: 'Robiola di Roccaverano', price: 3, allergens: ['milk'] }
    ],
    'Dolci': [
        { key: 'crostata', name: 'Crostata', price: 3, allergens: ['gluten', 'eggs'] },
        { key: 'nocciole', name: 'Torta di nocciole', price: 3, allergens: ['gluten', 'eggs', 'milk', 'nuts'] },
        { key: 'bunet', name: 'Bunet', price: 2, allergens: ['eggs', 'soy', 'milk', 'nuts'] }
    ],
    'Bevande': [
        { key: 'acqua', name: 'Acqua minerale (1 l)', price: 1.5 },
        { key: 'cortese', name: 'Vino Cortese', price: 6, allergens: ['sulphites'] },
        { key: 'rosato', name: 'Vino Rosato', price: 6, allergens: ['sulphites'] },
        { key: 'dolcetto', name: 'Dolcetto DOC "Benzo Oscar"', price: 7, allergens: ['sulphites'] },
        { key: 'cavanna', picture: 'dolcetto', name: 'Dolcetto DOC "Cavanna"', price: 7, allergens: ['sulphites'] },
        { key: 'elena', picture: 'dolcetto', name: 'Dolcetto DOC "Tenuta Elena"', price: 7, allergens: ['sulphites'] },
        { key: 'valletta', picture: 'dolcetto', name: 'Dolcetto DOC "La Valletta"', price: 7, allergens: ['sulphites'] },
        { key: 'munein', picture: 'dolcetto', name: 'Dolcetto DOC "Munein"', price: 7, allergens: ['sulphites'] }
    ]
};

// Posti di ogni tavolo, disposti in tre file sulla mappa
export const TABLES: number[] = [ 8, 8, 8, 6, 6, 6, 10, 10, 4 ];

// Ordini dei giorni precedenti: piatti scelti, coperti compresi
export const PAST_ORDERS: Array<{ [key: string]: number }> = [
    { cover: 2, ragu: 1, funghi: 1, acqua: 1, bunet: 1 },
    { cover: 4, ragu: 2, braciola: 2, patatine: 3, dolcetto: 1, acqua: 1 },
    { cover: 3, lepre: 2, salsiccia: 1, cortese: 1, crostata: 2 },
    { cover: 2, galletto: 2, patatine: 2, acqua: 1 },
    { cover: 6, funghi: 3, ragu: 3, coniglio: 2, peperonata: 2, acqua: 3, munein: 2, nocciole: 4 },
    { cover: 1, erbe: 1, acqua: 1 },
    { cover: 5, coniglio: 3, lepre: 2, patatine: 4, valletta: 1, rosato: 1, robiola: 3 }
];
