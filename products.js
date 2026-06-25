// src/routes/products.js
// The heart of the backend: cursor-based pagination that stays correct
// even when products are inserted or updated while a user is browsing.

import { Router } from "express";
import pool from "../db.js";

const router = Router();
const PAGE_SIZE = 20;

// ── HOW CURSOR PAGINATION WORKS ────────────────────────────────────────────────
//
// We sort products by (created_at DESC, id DESC).
// Two columns are needed because many products can share the same created_at
// timestamp. Using id (a UUID) as a tiebreaker makes the sort order unique
// and deterministic for every row.
//
// A "cursor" is just the (created_at, id) pair of the LAST product on the
// current page. To get the next page, we ask:
//   "Give me products where (created_at, id) < (cursor_created_at, cursor_id)"
// using row-value comparison — this is native SQL and uses the composite index.
//
// WHY THIS IS STABLE:
//   If 50 new products are inserted at the top, the cursor still points to
//   the same row. The next page starts right after that row, regardless of
//   what was inserted above it. No duplicates, no skipped rows.
//
// WHY OFFSET FAILS:
//   OFFSET 60 means "skip 60 rows then return 20". If 50 rows are inserted
//   before your position, your "60" now starts 50 rows too late. Also the DB
//   still has to scan those 60 rows to skip them — slow on large tables.
// ──────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/products
 * Query params:
 *   category  (optional) – filter by exact category name
 *   cursor    (optional) – opaque base64 token from a previous response
 *   limit     (optional) – page size, default 20, max 100
 */
router.get("/", async (req, res) => {
  try {
    const { category, cursor, limit: limitParam } = req.query;

    // Clamp page size between 1 and 100
    const limit = Math.min(Math.max(parseInt(limitParam) || PAGE_SIZE, 1), 100);

    // Decode cursor: it's a base64-encoded JSON string { created_at, id }
    let cursorData = null;
    if (cursor) {
      try {
        cursorData = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
      } catch {
        return res.status(400).json({ error: "Invalid cursor" });
      }
    }

    // ── Build query ────────────────────────────────────────────────────────────
    // We fetch limit+1 rows so we can tell if there's a next page without
    // a separate COUNT query (which would be slow on 200k rows).

    const params = [];
    const conditions = [];

    // Category filter
    if (category) {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }

    // Cursor condition: row-value comparison using the composite index
    // (created_at DESC, id DESC) means "older" = smaller created_at,
    // or same created_at but smaller id (UUID sorts lexicographically).
    if (cursorData) {
      params.push(cursorData.created_at, cursorData.id);
      conditions.push(
        `(created_at, id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // Fetch one extra row to detect if there's a next page
    params.push(limit + 1);
    const sql = `
      SELECT id, name, category, price, created_at, updated_at
      FROM products
      ${whereClause}
      ORDER BY created_at DESC, id DESC
      LIMIT $${params.length}
    `;

    const { rows } = await pool.query(sql, params);

    // ── Determine next cursor ──────────────────────────────────────────────────
    const hasNextPage = rows.length > limit;
    const products = hasNextPage ? rows.slice(0, limit) : rows;

    let nextCursor = null;
    if (hasNextPage) {
      const lastRow = products[products.length - 1];
      nextCursor = Buffer.from(
        JSON.stringify({ created_at: lastRow.created_at, id: lastRow.id }),
        "utf8"
      ).toString("base64url");
    }

    res.json({
      data: products,
      pagination: {
        limit,
        has_next_page: hasNextPage,
        next_cursor: nextCursor,     // pass this as ?cursor= to get next page
        // No total_count: COUNT(*) on 200k rows with filters is expensive.
        // If you need it, use a separate /count endpoint with caching.
      },
    });
  } catch (err) {
    console.error("GET /api/products error:", err.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/products/categories
 * Returns the list of distinct categories (cached at DB level via index scan).
 */
router.get("/categories", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT DISTINCT category FROM products ORDER BY category"
    );
    res.json({ data: rows.map((r) => r.category) });
  } catch (err) {
    console.error("GET /api/products/categories error:", err.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
