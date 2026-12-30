import { Provider } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

/**
 * Il collegamento con il server. Nella demo per GitHub Pages è sostituito da connection.pages.ts
 */
export { io } from 'socket.io-client';

export const storage: Pick<typeof Preferences, 'get' | 'set'> = Preferences;

export const connectionProviders: Provider[] = [];

// Indica se il server è nel browser, e se più schede possono usare lo stesso
export const inBrowser: boolean = false;
export const sharedByTabs: boolean = false;
