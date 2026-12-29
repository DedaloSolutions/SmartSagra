import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Ionic importa delle cartelle, che Node da solo non sa risolvere
    server: { deps: { inline: [ /@ionic/, /ionicons/ ] } }
  }
});
