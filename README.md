# BorrowLoop Frontend

BorrowLoop is a community lending platform where members can list items, request to borrow them, and manage borrowing requests. This repository contains the Angular frontend. It uses the separate BorrowLoop Flask API, backed by MongoDB.

## Run locally

You’ll need Node.js, npm, and the BorrowLoop backend. Use a Node.js version supported by the Angular CLI version installed in this project.

1. Start the Flask API from the `borrowloop-backend` folder. Follow the backend README to install its dependencies, then run `python run.py` with its virtual environment active.
2. Check that the [API health endpoint](http://127.0.0.1:5000/api/health) responds. The frontend expects the API at `http://127.0.0.1:5000/api`.
3. From the `borrowloop-frontend` folder, run:

   ```bash
   npm ci
   npm start
   ```

4. Open [BorrowLoop](http://localhost:4200/). Use the demo accounts documented in the backend README to test the borrower and lender workflows.

## Main pages

| Page | Route | What you can do |
| --- | --- | --- |
| Home | `/` | Explore the catalogue or start lending. |
| Browse Items | `/items` | Search by product name, category, or item ID. Filter by category and compare listings grouped under the same product. |
| Item Details | `/items/:id` | View a listing’s condition, deposit, and availability. Signed-in members can request available items. |
| Start Lending | `/list-item` | Publish a listing with its name, description, category, condition, and deposit. |
| My Requests | `/my-requests` | See outgoing requests, track their status, and cancel eligible requests. |
| Incoming Requests | `/incoming-requests` | See requests for items you own and accept or reject pending requests. |
| Log In and Sign Up | `/login` and `/register` | Access an existing account or create a new one. |

## Catalogue and availability

The catalogue loads active records from the Flask search endpoint. An active listing can be available or unavailable. Unavailable listings can still be viewed, and their detail pages disable borrowing. Paused and removed records are excluded by the public endpoint.

The catalogue counts listings separately from product groups. Multiple listings for the same product can share one card while retaining their own item IDs, conditions, deposits, and availability. Counts reflect the connected dataset.

## Test and build

Run the Jasmine/Karma test suite with Chrome installed:

```bash
npm test -- --watch=false --browsers=ChromeHeadless
```

The latest verified run passed **14 tests**, including catalogue search, availability labels, borrower cancellation, and lender decisions. The catalogue and request workflow tests use mock responses or services.

To build for production:

```bash
npm run build
```

Angular writes the production output to `dist/borrowloop-frontend`.

## Project structure

- `src/app/pages/` contains the page components and their tests.
- `src/app/services/auth.ts` handles sign-in, registration, and session state.
- `src/app/web-services/web-service.ts` handles catalogue, listing, and borrowing API calls.
- `src/app/app.routes.ts` defines the Angular routes.
- `public/` contains static assets, including representative catalogue images.