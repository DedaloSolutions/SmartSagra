# SmartSagra

Gestione completa del servizio al tavolo in una sagra: il cliente ordina dal telefono, l'accoglienza assegna i tavoli, il cameriere manda i piatti in cucina e tutti seguono l'ordine in tempo reale.

![Un ordine, dal telefono del cliente alla consegna al tavolo](docs/images/percorso.gif)

## Provala

Serve solo [Docker](https://docs.docker.com/get-docker/). Nessun account o servizio esterno.

```sh
docker compose up --build
```

Quando i servizi sono pronti apri **http://localhost:8100** e scegli un ruolo nella schermata di accesso.

| Ruolo | Email | Cosa può fare |
|---|---|---|
| Cliente | `cliente@example.com` | Ordinare, pagare, seguire l'ordine, prenotare un tavolo |
| Cassiere | `cassa@example.com` | Registrare ordini e incassi, calcolare il resto, consegnare i rimborsi, stampare la ricevuta |
| Accoglienza | `accoglienza@example.com` | Assegnare i tavoli sulla mappa, gestire le prenotazioni |
| Cameriere | `cameriere@example.com` | Inviare i piatti in cucina, consegnarli e sostituire quelli finiti |
| Cuoco | `cucina@example.com` | Vedere le comande e segnare i piatti pronti, finiti o esauriti |
| Amministratore | `admin@example.com` | Tutto, più modificare il menu, gli utenti e le impostazioni, e vedere il riepilogo degli incassi |

La password è `SagraDemo1!` per tutti.

- **Più ruoli insieme:** usa browser o finestre in incognito diverse, per vedere gli aggiornamenti in tempo reale.
- **Email:** arrivano nella casella di prova su http://localhost:8025, non vengono mai spedite davvero.
- **Pagamenti online:** sono simulati, e si può scegliere se farli riuscire o fallire.
- **Menu:** è quello della Sagra delle Tagliatelle di Cremolino (AL) del 2024. L'amministratore può cambiare piatti, prezzi, foto e allergeni dalla pagina "Menù", e riordinarli trascinandoli.
- **Ripartire da capo:** `docker compose up -d --force-recreate`. I dati restano in memoria, quindi la sagra torna allo stato iniziale con date aggiornate a oggi.
- **Dal telefono:** avvia con l'indirizzo del computer nella rete locale, ad esempio `APP_HOST=192.168.1.20 docker compose up --build`, e apri `http://192.168.1.20:8100`. Le credenziali sono pubbliche: fallo solo in una rete fidata.

## Schermate

| Menu | Ordine | Tavolo | Prenotazioni |
|---|---|---|---|
| ![Menu del cliente](docs/images/menu.png) | ![Stato dell'ordine](docs/images/ordine.png) | ![Tavolo del cameriere](docs/images/tavolo.png) | ![Prenotazioni della giornata](docs/images/prenotazioni.png) |

| Cucina | Mappa dei tavoli |
|---|---|
| ![Comande in cucina](docs/images/cucina.png) | ![Mappa dei tavoli](docs/images/tavoli.png) |
| **Cassa** | **Riepilogo** |
| ![Cassa](docs/images/cassa.png) | ![Riepilogo degli incassi](docs/images/riepilogo.png) |

L'interfaccia si adatta a telefono, tablet e desktop, ha un tema chiaro e uno scuro ed è disponibile in italiano e in inglese.

## Architettura

```mermaid
flowchart LR
    app["App<br>Angular, Ionic"] -- "HTTP" --> api["Backend<br>Node.js, Express"]
    app <-- "Socket.IO" --> api
    api -- "TypeORM" --> db[("MariaDB")]
    api -- "SMTP" --> mail["Email<br>Mailpit nella demo"]
```

- **`frontend/`**: una sola app per tutti i ruoli. Dopo una caduta della connessione ricarica da sola i dati.
- **`backend/`**: API, permessi per ruolo e aggiornamenti in tempo reale. Le migrazioni del database partono all'avvio.
- **`e2e/`**: prove dell'app completa in un browser.

Alcune scelte:

- **Importi:** i calcoli sono in centesimi, e ogni ordine conserva nome e prezzo dei piatti al momento dell'acquisto.
- **Richieste contemporanee:** pagamenti, stati dei piatti e prenotazioni usano blocchi nel database. Due casse non possono incassare lo stesso ordine e i posti prenotati non superano quelli disponibili.
- **Piatti finiti dopo l'ordine:** il cameriere li sostituisce o li toglie. Se l'ordine è già pagato, un sostituto più caro lo offre la sagra; la differenza a favore del cliente torna subito a chi ha pagato online (simulata), mentre in contanti si ritira in cassa a fine cena, così i camerieri non maneggiano soldi.
- **Prenotazioni:** il tavolo viene scelto in automatico lasciando meno posti vuoti possibile, e si libera se il cliente non arriva in tempo. Una sagra che non le accetta può disattivarle dalle impostazioni.

## Sviluppo

Servono Node.js 26 e un database MariaDB 10.4 vuoto.

```sh
# Backend, su http://localhost:8080
cd backend
npm ci
cp .example.env .env   # poi compila i valori: ENVIRONMENT=development, PORT=8080, database, chiave, cartelle e durate
npm run dev

# Frontend, su http://localhost:4200
cd frontend
npm ci
npm start
```

### Test

| Cartella | Comando | Cosa prova |
|---|---|---|
| `backend` | `npm test` | Permessi, menu, ordini, pagamenti, rimborsi, prenotazioni e richieste contemporanee |
| `frontend` | `npm test` | Importi, stati e aggiornamenti in tempo reale |
| `e2e` | `npm ci && npm run build && npm test` | Percorso completo, ogni formato di schermo e accessibilità WCAG AA |

I test creano database propri, con nome che termina in `_test`. Usano MariaDB su `127.0.0.1` con utente `root` senza password: per cambiarli imposta `TEST_DB_HOST`, `TEST_DB_USER` e `TEST_DB_PASSWORD`. Gli stessi controlli sono configurati per GitHub Actions a ogni push.

### App Android

La stessa app si può installare su Android 8 o successivo. Servono Android Studio 2026.1.4 o successivo e l'SDK di Android 17 (API 37).

```sh
cd frontend
npm ci
npm run android        # compila l'app e aggiorna il progetto Android
npm run android:open   # lo apre in Android Studio, da cui avviarlo su un telefono
```

Al primo avvio l'app chiede l'indirizzo del server, ad esempio `192.168.1.20`: telefono e server devono essere nella stessa rete. Se il server usa `CORS_ORIGINS`, aggiungi `http://localhost`, che è l'indirizzo interno dell'app. Nella demo è già presente: avviala con `APP_HOST`, come per usarla dal telefono.

A ogni push GitHub Actions compila anche un APK di prova, scaricabile dalla pagina dell'esecuzione.

## Limiti

- I pagamenti online sono solo simulati e le ricevute non hanno valore fiscale.

## Licenza

[MIT](LICENSE). Le illustrazioni dei piatti e delle schermate sono state create per questo progetto.
