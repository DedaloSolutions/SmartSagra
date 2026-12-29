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
    key: string, // Anche il nome del file con l'immagine
    name: string,
    price: number,
    description?: string,
    allergens?: Allergen[],
    soldOut?: boolean
}

export const MENU: { [category: string]: DemoPlate[] } = {
    'Primi': [
        { key: 'tagliatelle', name: 'Tagliatelle al ragù', price: 8.5, description: 'Pasta fresca all\'uovo, ragù cotto per quattro ore', allergens: ['gluten', 'eggs', 'milk', 'celery'] },
        { key: 'lasagne', name: 'Lasagne al forno', price: 9, description: 'Sfoglia sottile, besciamella e parmigiano', allergens: ['gluten', 'eggs', 'milk', 'celery'] },
        { key: 'polenta', name: 'Polenta e funghi', price: 7.5, description: 'Farina di mais macinata a pietra e funghi trifolati' }
    ],
    'Secondi': [
        { key: 'grigliata', name: 'Grigliata mista', price: 14, description: 'Costine, salsiccia, coppa e pollo alla brace' },
        { key: 'salsiccia', name: 'Salsiccia e fagioli', price: 9.5, description: 'Salsiccia alla griglia con fagioli in umido', allergens: ['celery'] },
        { key: 'galletto', name: 'Galletto alla brace', price: 11, description: 'Marinato con limone e rosmarino', soldOut: true }
    ],
    'Contorni': [
        { key: 'patatine', name: 'Patatine fritte', price: 4 },
        { key: 'insalata', name: 'Insalata mista', price: 3.5, description: 'Lattuga, pomodorini, cipolla e olive' }
    ],
    'Dolci': [
        { key: 'tiramisu', name: 'Tiramisù', price: 4.5, description: 'Fatto in casa ogni mattina', allergens: ['gluten', 'eggs', 'milk'] },
        { key: 'crostata', name: 'Crostata di ciliegie', price: 3.5, allergens: ['gluten', 'eggs', 'milk'] }
    ],
    'Bevande': [
        { key: 'acqua', name: 'Acqua naturale', price: 1, description: 'Bottiglia da mezzo litro' },
        { key: 'birra', name: 'Birra media', price: 5, description: 'Chiara, alla spina', allergens: ['gluten'] },
        { key: 'vino', name: 'Vino rosso', price: 3, description: 'Un calice', allergens: ['sulphites'] }
    ]
};

export const COVER_PRICE: number = 1.5;

// Posti di ogni tavolo, disposti in tre file sulla mappa
export const TABLES: number[] = [ 8, 8, 8, 6, 6, 6, 10, 10, 4 ];

// Ordini dei giorni precedenti: piatti scelti, coperti compresi
export const PAST_ORDERS: Array<{ [key: string]: number }> = [
    { cover: 2, tagliatelle: 1, lasagne: 1, acqua: 2, tiramisu: 1 },
    { cover: 4, tagliatelle: 2, grigliata: 2, patatine: 3, birra: 3, acqua: 1 },
    { cover: 3, polenta: 2, salsiccia: 1, vino: 2, crostata: 2 },
    { cover: 2, galletto: 2, patatine: 2, birra: 2 },
    { cover: 6, lasagne: 3, tagliatelle: 3, grigliata: 2, insalata: 2, acqua: 4, vino: 3, tiramisu: 4 },
    { cover: 1, salsiccia: 1, birra: 1 },
    { cover: 5, grigliata: 4, polenta: 1, patatine: 4, birra: 4, crostata: 3 }
];
