# Pennywise — Smart Expense Tracker

A small, responsive expense tracker made with React, Vite, and Chart.js. Add expenses, group them by category, search transactions, and track spending against a monthly budget.

## Run the app

You need Node.js 20.19+ or 22.12+ and npm.

```bash
npm install
npm run dev
```

Open the local address Vite prints in your browser. To make a production build, run `npm run build`. Run the automated data-safety tests with `npm test`.

## How to use it

1. Select **Add expense**.
2. Enter a short description, amount, date, and category, then select **Save expense**.
3. Review the monthly total, daily average, seven-day chart, and budget progress on the overview.
4. Select **Edit budget** or **Manage budget** to change the monthly spending limit.
5. Use the category tabs and search field above Recent transactions to find entries. On a transaction row, use the delete icon to remove it.
6. Select **Export backup** regularly to download a JSON backup. To restore it, select **Import backup** and choose a Pennywise JSON backup. The app validates the file and asks before replacing the current expenses and budget.

The dashboard starts with sample expenses so the charts are not empty. You can remove them individually.

## Your data and privacy

- Expense descriptions, dates, amounts, categories, and the budget are stored in this browser's localStorage. The app has no login, server, analytics, or third-party data service.
- Data is available only in this browser profile on this device. It does not sync between devices. Clearing browser site data, using private browsing, or losing the device can remove it. Export a backup and store it somewhere private.
- Importing a backup replaces the current list and budget after confirmation. Export the current data first if you may need to restore it.
- A browser storage failure leaves the in-memory view unchanged and displays a message. Export a backup and free browser storage space before retrying.
- The repository contains source code and sample transactions only. It does not contain your browser's localStorage or downloaded backup. Never commit a backup file; backup filenames are excluded by `.gitignore`.
- The UI uses system fonts and does not request remote fonts or send transaction data to GitHub. GitHub upload publishes the app source code only.

## Tech

React 18 · Vite 6 · Chart.js 4 · lucide-react · browser localStorage · Node.js built-in test runner
