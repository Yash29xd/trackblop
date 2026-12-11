# TrackBlop

A minimalist personal expense tracker built with plain HTML, CSS, and JavaScript for static hosting on GitHub Pages.

## Features

- **Log expenses in EUR with live INR equivalents**: Record item name, price in `€`, date, and payment method (`Card` or `Cash`). Every entry, chart tooltip, and summary displays `€` alongside its `₹` equivalent using an editable or live-fetched ECB EUR→INR rate.
- **Weekly & monthly summaries**: Navigate across weeks and months with period-over-period comparisons and Card vs. Cash split metrics.
- **Interactive breakdown**: Switch between weekly (Monday–Sunday) and monthly daily-bar views, paired with a period breakdown list.
- **Ledger search & filters**: Search by item name, filter by payment method or active week/month, and sort by date or price.
- **Durable persistence**:
  - **Browser storage (automatic)**: Dual-saved to `localStorage` and `IndexedDB`.
  - **Local JSON file auto-save (optional)**: Link a `.json` file on desktop Chrome/Edge so every change writes directly to disk.
  - **Private GitHub Gist sync (optional)**: Sync your log across devices using a private Gist in your own GitHub account (`gist`-scoped token stored only in your browser).
  - **Export**: Download CSV (with EUR and INR columns) or JSON backups anytime.

## Deploy on GitHub Pages

1. Push `index.html`, `styles.css`, `app.js`, and `.nojekyll` to your GitHub repository.
2. Open **Settings → Pages** in your repository.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch** and select your main branch (`/ (root)`).
4. Save and open the published GitHub Pages URL.

## Local Preview

```sh
python -m http.server 8080
```
