# SmartSagra

Table service for a *sagra*, the Italian village food festival. Customers order from their phones, reception seats them, waiters send the dishes to the kitchen, and everyone follows the order in real time.

![An order, from the customer's phone to the table](docs/images/order-flow.gif)

## Try it

**[Open the live demo](https://dedalosolutions.github.io/SmartSagra/)** and pick a role on the sign-in page. There is nothing to install and no account to create.

- **How it works:** everything runs in your browser, including the backend and its database, so nothing you do leaves your device.
- **Several roles at once:** open another tab and pick a different role to see the live updates. This needs a browser that supports shared workers; without them, each tab has its own festival.
- **Starting over:** close all the tabs.

### On your computer

To run the real services, with emails and separate devices, all you need is [Docker](https://docs.docker.com/get-docker/). No accounts or external services.

```sh
docker compose up --build
```

When the services are ready, open **http://localhost:8100** and pick a role on the sign-in page.

| Role | Email | What they can do |
|---|---|---|
| Customer | `cliente@example.com` | Order, pay, follow the order, book a table |
| Cashier | `cassa@example.com` | Take orders and payments, work out the change, hand out refunds, print receipts |
| Receptionist | `accoglienza@example.com` | Seat customers on the table map, manage bookings |
| Waiter | `cameriere@example.com` | Send dishes to the kitchen, serve them, replace those that ran out |
| Cook | `cucina@example.com` | See incoming orders, mark dishes as ready, run out or sold out |
| Administrator | `admin@example.com` | Everything above, plus editing the menu, users and settings, and viewing the revenue summary |

The password is `SagraDemo1!` for all of them.

- **Several roles at once:** use different browsers or incognito windows to see the live updates.
- **Language:** the interface is in English or Italian, depending on the browser, and can be switched from the menu. The sample data is in Italian.
- **Menu:** it comes from a real festival, the 2024 *Sagra delle Tagliatelle* in Cremolino, Piedmont. The administrator can edit dishes, prices, photos and allergens on the "Menu" page, and reorder them by dragging.
- **Emails:** they land in a test inbox at http://localhost:8025 and are never actually sent.
- **Online payments:** they are simulated, and you choose whether they succeed or fail.
- **Starting over:** run `docker compose up -d --force-recreate`. Data is kept in memory, so the festival goes back to its initial state, with dates relative to today.
- **From a phone:** start it with your computer's local network address, for example `APP_HOST=192.168.1.20 docker compose up --build`, and open `http://192.168.1.20:8100`. The credentials are public, so only do this on a network you trust.

## Screenshots

| Menu | Order | Table | Bookings |
|---|---|---|---|
| ![Customer menu](docs/images/menu.png) | ![Order status](docs/images/order.png) | ![A table, as seen by the waiter](docs/images/table.png) | ![Bookings of the day](docs/images/bookings.png) |

| Kitchen | Table map |
|---|---|
| ![Orders in the kitchen](docs/images/kitchen.png) | ![Table map](docs/images/tables.png) |
| **Cash register** | **Summary** |
| ![Cash register](docs/images/cash-register.png) | ![Revenue summary](docs/images/summary.png) |
| **Menu editing** | |
| ![Menu editing](docs/images/edit-menu.png) | |

The interface adapts to phones, tablets and desktops, and has a light and a dark theme.

## Architecture

```mermaid
flowchart LR
    app["App<br>Angular, Ionic"] -- "HTTP" --> api["Backend<br>Node.js, Express"]
    app <-- "Socket.IO" --> api
    api -- "TypeORM" --> db[("MariaDB")]
    api -- "SMTP" --> mail["Email<br>Mailpit in the demo"]
```

- **`frontend/`**: a single app for every role. It reloads its data on its own after a dropped connection.
- **`backend/`**: API, role-based permissions and real-time updates. Database migrations run at startup.
- **`e2e/`**: tests of the whole app in a browser.
- **`pages/`**: builds the live demo. The same backend code runs in a web worker, with SQLite in memory instead of MariaDB and small replacements for the Node.js modules it uses.

Some design choices:

- **Amounts:** calculations are done in cents, and each order keeps the name and price of its dishes at the time of purchase.
- **Concurrent requests:** payments, dish statuses and bookings use database locks. Two cashiers cannot collect the same order, and bookings never exceed the available seats.
- **Dishes that run out after ordering:** the waiter replaces or removes them. If the order is already paid, the festival covers the difference for a more expensive replacement. Money owed to the customer goes straight back if they paid online (simulated), or is collected at the cash desk after the meal if they paid in cash, so waiters never handle money.
- **Bookings:** the table is picked automatically to leave as few empty seats as possible, and is released if the customer does not arrive in time. Festivals that do not take bookings can turn them off in the settings.

## Development

You need Node.js 26 and an empty MariaDB 10.4 database.

```sh
# Backend, at http://localhost:8080
cd backend
npm ci
cp .example.env .env   # then fill in the values: ENVIRONMENT=development, PORT=8080, database, key, folders and durations
npm run dev

# Frontend, at http://localhost:4200
cd frontend
npm ci
npm start
```

### Tests

| Folder | Command | What it covers |
|---|---|---|
| `backend` | `npm test` | Permissions, menu, orders, payments, refunds, bookings and concurrent requests |
| `frontend` | `npm test` | Amounts, statuses and real-time updates |
| `e2e` | `npm ci && npm run build && npm test` | The complete flow, every screen size and WCAG AA accessibility |
| `pages`, then `e2e` | `npm ci && npm run build`, then `npm run test:pages` | The live demo, with several roles in the same browser |

The tests create their own databases, with names ending in `_test`. They use MariaDB at `127.0.0.1` with user `root` and no password: to change this, set `TEST_DB_HOST`, `TEST_DB_USER` and `TEST_DB_PASSWORD`. GitHub Actions runs the same checks on every push, and publishes the live demo from `main`. To open it locally, run `npm start` in `pages` after building it.

### Android app

The same app can be installed on Android 8 or later. You need Android Studio 2026.1.4 or later and the Android 17 SDK (API 37).

```sh
cd frontend
npm ci
npm run android        # builds the app and updates the Android project
npm run android:open   # opens it in Android Studio, where you can run it on a phone
```

On first launch the app asks for the server address, for example `192.168.1.20`: the phone and the server must be on the same network. If the server uses `CORS_ORIGINS`, add `http://localhost`, which is the app's internal address. The demo already includes it: start it with `APP_HOST`, as you would to use it from a phone.

GitHub Actions also builds a test APK on every push, which you can download from the run's page.

## Limitations

- Online payments are only simulated, and receipts have no fiscal value.

## License

[MIT](LICENSE). The illustrations of the dishes and screens were created for this project.
