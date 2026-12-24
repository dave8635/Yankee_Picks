# Yankee Picks — Stock & Sales

Yankee Picks is a small inventory and sales management app for one shop. It runs fully in the browser and saves your data on your device, so you can try it without a server or a database.

## What it does

- **Overview** — see net revenue for the last 7, 30 or 90 days, the products that need restocking, and the latest sales.
- **Inventory** — search, filter and sort products. Add or edit a product. Restock with one click.
- **Sales** — record a new sale with one or more items. The app reduces stock for you. Mark pending orders as paid, cancel them, or refund them. A refund puts the items back in stock.
- **Insights** — see revenue by category, sales by channel, the best-selling products, and the health of your stock.
- **Search** — press `/` and type to find a product or an order from any page.

The app comes with sample data: 12 products and 250 orders.

## Tech stack

- React 19 and TypeScript
- Vite 6
- Motion for animations
- Lucide for icons
- Fontsource for the bundled fonts
- Browser `localStorage` for saved data (no backend)

## Run the app in VS Code

You need [Node.js](https://nodejs.org/) version 18 or newer and [VS Code](https://code.visualstudio.com/).

1. Install Node.js if you do not have it. Run `node -v` in a terminal to check the version.
2. Install the Git extension for VS Code, or use the Git command line.
3. Clone the repository:

   ```bash
   git clone https://github.com/dave8635/Yankee_Picks.git
   ```

4. In VS Code, click **File → Open Folder** and pick the `Yankee_Picks` folder.
5. In VS Code, click **Terminal → New Terminal** to open a terminal in that folder.
6. Install the packages:

   ```bash
   npm install
   ```

7. Start the development server:

   ```bash
   npm run dev
   ```

8. Open the address shown in the terminal, usually <http://localhost:5173>. The page reloads when you change the code.

To stop the server, press `Ctrl + C` in the terminal.

## Run the app in another IDE

The steps are the same in any editor, such as WebStorm, Sublime Text or Neovim:

1. Install Node.js version 18 or newer.
2. Clone the repository and open the `Yankee_Picks` folder in your editor.
3. Open a terminal in that folder.
4. Run `npm install`, then `npm run dev`.
5. Open <http://localhost:5173> in your browser.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server with live reload. |
| `npm run build` | Checks the types and builds the app for production into `dist/`. |
| `npm run preview` | Serves the built `dist/` folder so you can test it. |
| `npm run typecheck` | Checks the TypeScript types only. |

## Your data

The app stores your products and orders in your browser. They stay after you close the tab or restart the server.

To start again with the sample data, clear the site data for `localhost` in your browser settings (or clear the local storage keys `yankee-picks.products.v1` and `yankee-picks.orders.v1`).

## Project structure

```
src/
  App.tsx                  Main app, page routing and saved state
  types.ts                 Shared TypeScript types
  styles.css               All styles and breakpoints
  data/seed.ts             Sample products and orders
  lib/
    analytics.ts           Revenue, stock and sales calculations
    format.ts              Number, money and date formatting
    usePersistentState.ts  Saves state to localStorage
  components/              Sidebar, top bar, drawers, modal and shared UI
  views/                   Overview, Inventory, Sales and Insights pages
```
