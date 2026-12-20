# Roastery Counter — Cafe POS & Sheets Ledger

An installable (PWA) cafe cashier point-of-sale app built with React, Vite, TypeScript, and Tailwind CSS.

## Features

- **Cashier Register (IQD)**: Quick-add items with one tap, customize via the **Customize** button, manual cash tendered input with live change calculation, and instant whole-IQD formatting.
- **Custom Sections & Subsections**: Add, rename, or delete menu sections and optional subsections directly from **Menu Items**.
- **Customizable Modifiers & Pricing**: Add, rename, reorder, or remove modifier groups (single choice or multiple choice) and edit each option's IQD price adjustment.
- **Direct Thermal Printing (58mm / 80mm)**: Sends receipts straight to your printer without an in-app preview popup, with per-order reprint and single-order delete in the Completed Order Log.
- **Offline-Ready Installable App**: Installable on Windows, Mac, Android, and iOS via the **Install App** button, with offline support and local storage persistence.
- **Google Sheets Sync**: Optional client-side Google Sign-In syncing orders and daily income totals to two tabs (`Order Summary` and `Daily Income`).

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

This repository includes `.github/workflows/deploy.yml` for automatic deployment:

1. Push this project to your GitHub repository on the `main` branch.
2. In your GitHub repo, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. Wait for the workflow to finish — your app will be live at `https://<your-username>.github.io/<repo-name>/`.

The workflow automatically detects your Pages URL path (whether a repo subpath like `/<repo-name>/` or a custom domain) and sets `VITE_BASE_PATH` so assets, app icons, the web manifest, and the offline service worker resolve properly.

## Enable Google Sheets Sign-In on Your Live Domain

If you want Google Sheets sync to work on GitHub Pages (or Vercel/Netlify/custom domain):

1. Open your **Firebase Console** → **Authentication → Settings → Authorized domains** and add `<your-username>.github.io` (or your custom domain).
2. In **Google Cloud Console** → **APIs & Services → Credentials**, add your live origin URL (`https://<your-username>.github.io`) to **Authorized JavaScript origins** on your OAuth 2.0 Web Client.

All core POS features (menu editing, sections, modifiers, orders, printing, and offline use) work without signing in.

## Silent Thermal Printing (Optional)

To bypass the browser print dialog completely on a dedicated cashier computer, set your thermal printer as the OS default printer and launch Chrome or Edge with `--kiosk-printing`.
