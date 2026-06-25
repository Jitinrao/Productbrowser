# CodeVector Product Browser

A backend service that lets someone browse 2,000,000 products in newest-first order, filter by category, and page through them without duplicates or skips while new data arrives.

## What I chose

- Node.js + Express for the API layer
- MongoDB for storage because you asked for MongoDB
- Cursor-based pagination using the last seen `createdAt` and `id` values so the view stays consistent even when new rows are inserted

## Why this approach

Offset pagination would become unstable once rows are inserted at the top of the list. Cursor pagination avoids that by anchoring each page to the last item from the previous page, which keeps the result set consistent and fast.

## API

### GET /api/products

Query parameters:

- `category` optional exact category filter
- `cursor` optional opaque cursor from the previous page
- `limit` optional page size, default 20 and max 100

Example:

```bash
curl "http://127.0.0.1:3000/api/products?limit=3"
```

### GET /api/products/categories

Returns the distinct product categories.

### GET /health

Health check endpoint.

## Running locally

```bash
npm install
cp .env.example .env
# Edit .env and set MONGODB_URI if needed
npm run seed
npm start
```

Then open:

- http://localhost:3000
- http://localhost:3000/api/products

## Seed script

The seeding script creates 2,000,000 products in batches of 10,000 using `insertMany`, which is much faster than inserting one document at a time.

## What I would improve with more time

- Add a small admin endpoint to insert or update products while the app is running so the pagination stability can be demonstrated live
- Add rate limiting and caching for the categories endpoint
- Add a proper frontend state layer for previous-page navigation
