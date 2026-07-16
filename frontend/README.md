# Retail POS Frontend Prototype

**Author:** Rody Leyva (SEG 10)
**Course:** CEN4021 Software Engineering II
**Deliverable:** D5 — UXD, Prototyping & Testing

Vanilla HTML/CSS/JavaScript prototype for the Retail Checkout Lane POS System. Talks to Don's FastAPI backend running on `http://127.0.0.1:8000`.

## Files

- `index.html` — single-page shell with all four screens (Login, Main POS, Payment, Receipt)
- `styles.css` — layout and styling for all screens
- `app.js` — application logic, API client, view switching, and event handlers
- `README.md` — this file

## Running Locally

**1. Start Don's backend** (from the `backend/` directory of the repo):

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

**2. Open the frontend:**

Simply open `frontend/index.html` in a web browser (Chrome, Firefox, Safari, or Edge). The prototype does not require a build step or a separate frontend server.

**3. Sign in:**

- Username: `cashier`
- Password: `password`

## Features Implemented

Everything Don's `frontend/README.md` function list called for:

| Feature | Where |
|---|---|
| Authenticate user | Login screen |
| Display login errors | Red banner under the login form |
| Store authentication token | `localStorage` under `pos_token` |
| Include token in all protected API requests | `api()` helper adds `Authorization: Bearer …` header |
| Request a new basket | Automatic after login and after New Transaction |
| Display an empty shopping basket | Cart panel shows "Cart is empty" |
| Add a selected product | Click any product card |
| Refresh basket totals | Subtotal, tax, and total update after every basket change |
| Increase / decrease item quantity | `+` / `−` buttons or type directly in the qty field |
| Delete item from basket | `Remove` button in the cart row (also fires when quantity drops below 1) |
| Accept cash received | Payment screen input |
| Display insufficient payment errors | Red banner on the Payment screen |
| Submit payment to the backend | `POST /baskets/{id}/payment` |
| Display purchased items | Receipt screen items table |
| Display subtotal, tax, total | Receipt totals block |
| Display cash received and change | Receipt totals block |
| Display transaction completion message | "Transaction Complete. Thank you!" |

## Matches the 10 Functional Test Cases

The frontend has been verified against every one of Don's test cases (TC-01 through TC-10) by driving the same endpoints and validating the same expected results. Details in the D5 doc.

## Design Notes

- **State-driven view switching:** all four screens live in `index.html`; `showView()` toggles their visibility. Keeps navigation snappy and avoids full page reloads.
- **Products hardcoded in the frontend:** the backend does not currently expose a `GET /products` endpoint, so the product catalog is duplicated as a small constant in `app.js`. IDs and prices match the seed data in `backend/database.py`. If we add `/products` later, swapping to a live fetch is a one-line change.
- **Bearer token via `localStorage`:** persists the session across page reloads so a browser refresh does not force a re-login.
- **7% tax rate** is applied server-side by the backend, so the frontend always displays whatever the backend returns rather than recomputing.
