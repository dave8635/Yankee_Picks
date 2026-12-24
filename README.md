# Yankee Picks — Stock & Sales

Yankee Picks is a small inventory and sales management app for one shop. It has a web front end and a hosted Convex backend, so every phone and computer in your team sees the same live data.

## What it does

- **Overview** — see net revenue for the last 7, 30 or 90 days, the products that need restocking, and the latest sales.
- **Inventory** — search, filter and sort products. Add or edit a product. Receive new stock as a new batch with its own unit cost.
- **Stock batches (FIFO)** — every delivery of a product is its own batch. When a product already exists, receive more stock as a new batch with the new cost. Sales take units from the oldest batch first (FIFO).
- **Sales** — record a new sale with one or more items. The app reduces stock for you and records the cost of goods from the batches it took. Mark pending orders as paid, cancel them, or refund them. A refund puts the items back into the batches they came from.
- **Insights** — see revenue by category, sales by channel, the best-selling products, and the health of your stock.
- **Search** — press `/` and type to find a product or an order from any page.
- **Shared data** — all devices read and write the same database. A sale on one phone shows up on the others at once.
- **Access code** — one team code protects the workspace. Each device asks for it once and remembers it.

The database starts with sample data: 12 products and 250 orders. You can edit or replace it in the app.

## Tech stack

- React 19 and TypeScript
- Vite 6
- Convex for the backend functions and the database
- Motion for animations
- Lucide for icons
- Fontsource for the bundled fonts

## Run the app in VS Code

You need [Node.js](https://nodejs.org/) version 18 or newer and [VS Code](https://code.visualstudio.com/).

1. Install Node.js if you do not have it. Run `node -v` in a terminal to check the version.
2. Clone the repository:

   ```bash
   git clone https://github.com/dave8635/Yankee_Picks.git
   ```

3. In VS Code, click **File → Open Folder** and pick the `Yankee_Picks` folder.
4. In VS Code, click **Terminal → New Terminal** to open a terminal in that folder.
5. Install the packages:

   ```bash
   npm install
   ```

6. Start the development server:

   ```bash
   npm run dev
   ```

7. Open the address shown in the terminal, usually <http://localhost:5173>.
8. Enter the team access code on the lock screen. Ask the store manager for the code.

The file `.env` holds the public Convex deployment URL (`VITE_CONVEX_URL`). It is not a secret. The app uses it to reach the backend.

To stop the server, press `Ctrl + C` in the terminal.

## Run the app in another IDE

The steps are the same in any editor, such as WebStorm, Sublime Text or Neovim:

1. Install Node.js version 18 or newer.
2. Clone the repository and open the `Yankee_Picks` folder in your editor.
3. Open a terminal in that folder.
4. Run `npm install`, then `npm run dev`.
5. Open <http://localhost:5173> in your browser and enter the team access code.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server with live reload. |
| `npm run build` | Checks the types and builds the app for production into `dist/`. |
| `npm run preview` | Serves the built `dist/` folder so you can test it. |
| `npm run typecheck` | Checks the TypeScript types only. |

## Backend and database

The backend lives in the `convex/` folder:

- `convex/schema.ts` — the `products`, `batches` and `orders` tables.
- `convex/shop.ts` — the backend functions: read the workspace, seed the sample data, add or edit a product, receive a stock batch, record a sale (FIFO batches), mark an order as paid, refund an order, and backfill batches.
- `convex/seedData.ts` — the sample products and orders.
- `convex/convex.config.ts` — declares the `APP_ACCESS_CODE` environment variable.

The app connects to the Convex deployment named in `.env` (`VITE_CONVEX_URL`). The deployment also holds the secret `APP_ACCESS_CODE`.

### Change the access code

The code is stored on the Convex deployment, not in the code. To change it, open the Convex dashboard for the project, go to the deployment → **Settings → Environment Variables**, and edit `APP_ACCESS_CODE`. You can also run:

```bash
npx convex env set APP_ACCESS_CODE "your-new-code"
```

When the code changes, every device asks for the new code the next time it loads the app.

### Change the backend functions

After you edit a file in `convex/`, push the change to the deployment:

```bash
npx convex dev      # for development, keeps syncing
npx convex deploy   # for the production deployment
```

Both commands need a logged-in Convex account that owns the project. The first run asks you to sign in.

## Publish the website

The front end is a static site. Run `npm run build` and upload the `dist/` folder to any static host, such as Netlify, Vercel or Cloudflare Pages. The committed `.env` sets `VITE_CONVEX_URL`, so the published site connects to the same backend with no extra settings. If your host asks for an environment variable, add `VITE_CONVEX_URL` with the URL from `.env`.

## Project structure

```
convex/
  schema.ts                Database tables and indexes
  shop.ts                  Backend queries and mutations
  seedData.ts              Sample products and orders
  validators.ts            Shared data rules
  convex.config.ts         App config and declared environment variables
  _generated/              Generated Convex types (do not edit by hand)
src/
  App.tsx                  Main app, access lock, page routing and actions
  types.ts                 Shared TypeScript types
  styles.css               All styles and breakpoints
  data/seed.ts             Category names and colors
  lib/
    analytics.ts           Revenue, stock and sales calculations
    format.ts              Number, money and date formatting
    errors.ts              Reads error messages from the backend
  components/              Sidebar, top bar, drawers, modal, lock screen and shared UI
  views/                   Overview, Inventory, Sales and Insights pages
```
